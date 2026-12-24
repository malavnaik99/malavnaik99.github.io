// Cost Rental app: the eligibility checker (/cost-rental/eligibility/), the home list (/cost-rental/) and each
// scheme page's live status. Indicative only: each landlord makes the decision.
// Rules come from _data/ireland_rates.json (cost_rental: the income limits, 35% test, each with its official quote);
// tax rates from _data/tax.json, which the deploy exports from scripts/rent_build.py (one set of tax rates site-wide).
// Who each home size suits, and how much rent is accepted, differ by landlord: _data/cost_rental_landlords.json.
// Nothing typed here is sent anywhere. The checker keeps its answers in this browser (localStorage) for 90 days, so a return
// visit opens them and the home list can mark which schemes fit; "Clear my answers" removes them. "Copy link"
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

// Does "C:1-2" (a couple with 1 to 2 children; the codes are explained in _data/cost_rental_landlords.json) describe a household?
function suits(code, h) {
  var m = /^(1|2|3|4|n2|C|C\+1|C\+2)(?::(\d)-(\d?))?$/.exec(code), a = h.adults, couple = !!h.couple && a >= 2, kids = h.children || 0;
  var who = { C: a === 2 && couple, "C+1": a === 3 && couple, "C+2": a === 4 && couple, n2: a === 2 && !couple }[m[1]];
  if (who === undefined) who = a === +m[1];
  return who && kids >= (m[2] || 0) && kids <= (m[2] ? m[3] || Infinity : 0);
}
function sizesFor(guide, h) {  // the home sizes a landlord's guide gives this household, smallest first
  return ["studio", "1-bed", "2-bed", "3-bed", "4-bed"].filter(function (z) { return ((guide || {})[z] || []).some(function (c) { return suits(c, h); }); });
}

// The checker's result. h: { where, living, adults, couple, children, any (an income was entered), nets: [yearly net income of
// each adult], estimated (from gross pay), owns, support }; the questions are "yes", "no", "unsure" or "" (not answered).
// R: _data/ireland_rates.json cost_rental. G: { usual, landlords } from the build. lowest: { dublin, elsewhere }: the lowest rent
// listed for each size. state: part (questions left), likely, ask (the landlord) or outside (the usual rules).
var NEAR = 2500;  // an estimate this close to the limit can fall on either side of it
function assess(h, R, G, lowest) {
  var net = (h.nets || []).reduce(function (s, n) { return s + Math.max(0, Number(n) || 0); }, 0);
  var cap = h.where === "dublin" ? R.cap_dublin : R.cap_elsewhere, out = [], ask = [], left = [], close = h.estimated && Math.abs(cap - net) <= NEAR;
  if (!h.where) left.push("where");
  if (!h.living) left.push("living"); else if (h.living === "no") out.push("living"); else if (h.living === "unsure") ask.push("living");
  if (!h.any) left.push("income"); else if (h.where && close) ask.push("income"); else if (h.where && net > cap) out.push("income");  // "shall not exceed": exactly the limit is within it
  if (!h.owns) left.push("owns"); else if (h.owns === "yes") out.push("owns"); else if (h.owns === "unsure") ask.push("owns");
  if (!h.support) left.push("support"); else if (h.support === "yes") out.push("support"); else if (h.support === "unsure") ask.push("support");
  var usual = sizesFor(G.usual.sizes, h), some = ["studio", "1-bed", "2-bed", "3-bed", "4-bed"].filter(function (z) {
    return usual.indexOf(z) < 0 && G.landlords.some(function (l) { return sizesFor(l.sizes, h).indexOf(z) > -1; }); });
  if (!usual.length && !some.length) ask.push("size");
  var rents = usual.concat(some).map(function (z) { return ((lowest || {})[h.where] || {})[z]; }).filter(Boolean);
  var maxRent = Math.floor(net * R.afford_pct / 100 / 12), least = rents.length ? Math.min.apply(null, rents) : 0;
  return { state: out.length ? "outside" : left.length ? "part" : ask.length ? "ask" : "likely", out: out, ask: ask, left: left, net: net, cap: cap, room: cap - net,
    maxRent: maxRent, usual: usual, some: some, least: least, low: !!(h.any && h.where && least && maxRent < least) };
}

// How one scheme fits the household from the checker, for the notes on /cost-rental/.
// h: { net, adults, couple, children, blocked (outside the rules whatever the scheme) }. s: { cap: the scheme's income limit,
// need: { "1-bed": 44058, … }: the net income each size needs at its landlord's percentage, sizes: the landlord's own size
// guide (null: not known), firm: that percentage is a limit }. usual: the Housing Agency's size guide.
function schemeFit(h, s, usual) {
  if (h.blocked) return "blocked";
  if (h.net > s.cap) return "income";
  var mine = sizesFor(s.sizes || usual, h), sizes = Object.keys(s.need).filter(function (z) { return mine.indexOf(z) > -1; });
  if (!sizes.length) return s.sizes ? "size" : "asksize";
  return sizes.some(function (z) { return h.net >= s.need[z]; }) ? "fits" : s.firm ? "budget" : "askrent";
}

// The checker's answers as the text after "#" in the page address, and back. Only these fields; defaults left out.
var FIELDS = ["where", "living", "adults", "children", "couple", "married", "kind", "pay0", "pay1", "pay2", "pay3",
  "pension0", "pension1", "pension2", "pension3", "owns", "support"];
var DEFAULTS = { adults: "1", children: "0", kind: "net", couple: "", married: "" };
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

// Saved answers, or null when there are none or they're over 90 days old. result.couple was added later: older ones have it in answers.
function fresh(saved, now) {
  if (!saved || !saved.answers || !(now - saved.saved < 90 * 864e5)) return null;
  if (saved.result && saved.result.couple == null) saved.result.couple = saved.answers.couple === "1";
  return saved;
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
// How soon a deadline is, by the calendar in Ireland: [key for its colour, words]. Never called for a date that has passed.
function dueText(ms, now) {
  var days = Math.round((Date.parse(irishDay(ms)) - Date.parse(irishDay(now))) / DAY);
  return days < 1 ? ["now", "Closing today"] : days <= 3 ? ["soon", "Closing within 3 days"] : days <= 7 ? ["week", "Closing within 7 days"] : ["later", "Closing later"];
}
// The home list's filters as the address after "?", and back. ok: { county: [every value offered], … }; anything else is dropped.
var FILTER_KEYS = ["county", "size", "show", "sort"];
function filterQuery(f, search) {  // keeps whatever else is in the address, such as ?utm_source=
  var q = new URLSearchParams(search || "");
  FILTER_KEYS.forEach(function (k) { if (f[k]) q.set(k, f[k]); else q.delete(k); });
  return q.toString();
}
function filtersFrom(search, ok) {  // null when the address names no filter
  var q = new URLSearchParams(search || ""), f = {}, any = false;
  FILTER_KEYS.forEach(function (k) { if (q.has(k)) { any = true; f[k] = ok[k].indexOf(q.get(k)) > -1 ? q.get(k) : ""; } });
  return any ? f : null;
}
function dayText(iso, now) {  // when a scheme was last checked: "today", "yesterday" or "on 21 December 2026"
  if (iso === irishDay(now)) return "today";
  if (iso === irishDay(now - DAY)) return "yesterday";
  return "on " + new Date(iso + "T12:00:00Z").toLocaleDateString("en-IE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
// The page's first sentence and the next: answer() in scripts/cost_rental.py writes the same for the page's code.
// Each list holds { name, opens, closes, opensLabel, closesLabel } with short labels ("9 December at 14:00"), so the text takes
// the same room before and after this script changes the date to "today".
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
  // the checker, on 34 households
  var P = require("../_data/cost_rental_landlords.json"), guide = function (id) { return P.landlords.filter(function (l) { return l.id === id; })[0]; };
  var low = { dublin: { "1-bed": 1245, "2-bed": 1346.59 }, elsewhere: { "1-bed": 673, "2-bed": 934 } };
  var all = { where: "dublin", living: "yes", adults: 1, couple: false, children: 0, any: true, nets: [50000], owns: "no", support: "no" };
  [ // what's different from a single person on €50,000 net applying in Dublin → state, reasons, usual sizes
    [{}, "likely", "", "1-bed"],
    [{ nets: [66000] }, "likely", "", "1-bed"], [{ nets: [66001] }, "outside", "income"],                          // exactly the limit is within it
    [{ where: "elsewhere", nets: [59000] }, "likely", ""], [{ where: "elsewhere", nets: [59001] }, "outside", "income"],
    [{ adults: 2, couple: true, nets: [35000, 32000] }, "outside", "income", "1-bed 2-bed"],                       // incomes add up
    [{ adults: 2, couple: true, nets: [35000, 31000] }, "likely", "", "1-bed 2-bed"],
    [{ living: "no" }, "outside", "living"], [{ living: "unsure" }, "ask", "living"], [{ living: "" }, "part", "living"],
    [{ owns: "yes" }, "outside", "owns"], [{ owns: "unsure" }, "ask", "owns"], [{ owns: "" }, "part", "owns"],     // no answer is never a "no"
    [{ support: "yes" }, "outside", "support"], [{ support: "unsure" }, "ask", "support"], [{ support: "" }, "part", "support"],
    [{ where: "" }, "part", "where"], [{ any: false, nets: [] }, "part", "income"],
    [{ where: "", living: "", any: false, nets: [], owns: "", support: "" }, "part", "where living income owns support"],
    [{ owns: "yes", support: "", living: "" }, "outside", "owns"],                                                 // one clear "no" is enough
    [{ living: "no", owns: "yes", nets: [90000] }, "outside", "living income owns"],
    [{ estimated: true, nets: [67500] }, "ask", "income"], [{ estimated: true, nets: [64000] }, "ask", "income"],  // an estimate near the limit
    [{ estimated: true, nets: [69000] }, "outside", "income"], [{ estimated: true, nets: [60000] }, "likely", ""],
    [{ adults: 2, couple: true, children: 1 }, "likely", "", "2-bed"], [{ adults: 2, couple: true, children: 2 }, "likely", "", "2-bed 3-bed"],
    [{ adults: 2, couple: true, children: 3 }, "likely", "", "2-bed 3-bed 4-bed"], [{ children: 1 }, "likely", "", "2-bed"],
    [{ children: 3 }, "likely", "", "2-bed 3-bed 4-bed"], [{ adults: 2 }, "likely", "", "2-bed"], [{ adults: 3 }, "likely", "", "3-bed"],
    [{ adults: 4 }, "likely", "", "4-bed"], [{ adults: 3, couple: true, children: 2 }, "ask", "size", ""]          // in no landlord's guide
  ].forEach(function (c, i) {
    var a = assess(Object.assign({}, all, c[0]), R, P, low), why = (a.state === "outside" ? a.out : a.state === "ask" ? a.ask : a.left).join(" ");
    assert.deepStrictEqual([a.state, why], [c[1], c[2]], "household " + i + ": " + JSON.stringify(c[0]));
    if (c[3] !== undefined) assert.strictEqual(a.usual.join(" "), c[3], "sizes of household " + i);
  });
  assert.deepStrictEqual(assess(all, R, P, low).some, ["studio"]);                                    // the LDA lets studios
  assert.strictEqual(assess(Object.assign({}, all, { nets: [48000] }), R, P, low).maxRent, 1400);     // 35% of €48,000
  assert.ok(assess(Object.assign({}, all, { nets: [20000] }), R, P, low).low && !assess(all, R, P, low).low);  // too low for any rent listed
  assert.ok(!assess(Object.assign({}, all, { where: "elsewhere", nets: [24000] }), R, P, low).low);   // €700 a month covers Monaghan's €673
  // each landlord's own size guide
  var two = { adults: 2, couple: true, children: 0 }, fam = { adults: 2, couple: true, children: 1 };
  assert.deepStrictEqual(sizesFor(guide("lda").sizes, two), ["studio", "1-bed", "2-bed"]); assert.deepStrictEqual(sizesFor(guide("circle").sizes, two), ["1-bed"]);
  assert.deepStrictEqual(sizesFor(guide("lda").sizes, fam), ["2-bed", "3-bed"]); assert.deepStrictEqual(sizesFor(guide("circle").sizes, fam), ["2-bed"]);
  assert.deepStrictEqual(sizesFor(guide("lda").sizes, { adults: 3, couple: true, children: 0 }), ["2-bed", "3-bed"]);
  assert.deepStrictEqual(sizesFor(guide("lda").sizes, { adults: 1, children: 3 }), ["3-bed", "4-bed"]); assert.deepStrictEqual(sizesFor(null, two), []);
  // how a scheme fits
  var U = P.usual.sizes, me = { net: 40000, adults: 1, couple: false, children: 0 }, one = { cap: 66000, need: { "1-bed": 39000 }, sizes: guide("lda").sizes, firm: true };
  var fit = function (h, s) { return schemeFit(Object.assign({}, me, h), Object.assign({}, one, s), U); };
  assert.strictEqual(fit({}, {}), "fits"); assert.strictEqual(fit({ net: 39000 }, {}), "fits"); assert.strictEqual(fit({ net: 38999 }, {}), "budget");
  assert.strictEqual(fit({ net: 38999 }, { firm: false }), "askrent"); assert.strictEqual(fit({ net: 60000 }, { cap: 59000 }), "income");
  assert.strictEqual(fit({}, { need: { "2-bed": 39000 } }), "size"); assert.strictEqual(fit({}, { need: { "2-bed": 39000 }, sizes: null }), "asksize");  // Tuath's guide isn't known
  assert.strictEqual(fit({ adults: 3, couple: true, children: 2 }, { sizes: null }), "asksize"); assert.strictEqual(fit({ blocked: true }, {}), "blocked");
  // saved answers: 90 days, and ones saved before Dec 2026's changes still open
  var kept0 = { answers: { couple: "1", owns: "no" }, result: { net: 5, adults: 2, children: 0 }, saved: 1000 };
  assert.strictEqual(fresh(kept0, 1000 + 91 * 864e5), null); assert.strictEqual(fresh(kept0, 2000).result.couple, true); assert.strictEqual(fresh(null, 5), null);
  // answers in the page address
  var ans = { where: "dublin", adults: "2", children: "0", couple: "1", married: "", kind: "gross", pay0: "34000", owns: "no", living: "yes" };
  assert.strictEqual(encodeAnswers(ans), "where=dublin&living=yes&adults=2&couple=1&kind=gross&pay0=34000&owns=no");
  assert.deepStrictEqual(decodeAnswers("#" + encodeAnswers(ans)), { where: "dublin", living: "yes", adults: "2", couple: "1", kind: "gross", pay0: "34000", owns: "no" });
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
  // how soon a deadline is: whole days in Ireland, not 24-hour blocks
  var due = function (now) { return dueText(t0, now)[1]; };
  assert.strictEqual(due(t0 - H), "Closing today"); assert.strictEqual(due(t0 - 16 * H), "Closing today");       // 1am the same day
  assert.strictEqual(due(t0 - 18 * H), "Closing within 3 days"); assert.strictEqual(due(t0 - 3 * DAY), "Closing within 3 days");
  assert.strictEqual(due(t0 - 4 * DAY), "Closing within 7 days"); assert.strictEqual(due(t0 - 7 * DAY), "Closing within 7 days"); assert.strictEqual(due(t0 - 8 * DAY), "Closing later");
  assert.strictEqual(dueText(Date.UTC(2026, 9, 26, 12), Date.UTC(2026, 9, 23, 12))[1], "Closing within 3 days");  // over the clock change
  // filters in the address
  var OK = { county: ["", "Cork", "Dublin"], size: ["", "2-bed"], show: ["", "open", "all"], sort: ["", "rent"] };
  assert.strictEqual(filterQuery({ county: "Cork", size: "", show: "all" }, "?utm_source=x&size=2-bed"), "utm_source=x&county=Cork&show=all");
  assert.deepStrictEqual(filtersFrom("?county=Cork&size=9-bed", OK), { county: "Cork", size: "" });               // an unknown value shows all
  assert.strictEqual(filtersFrom("?utm_source=x", OK), null);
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

  function put(el, text) { if (el && el.textContent !== text) el.textContent = text; }  // no change, nothing for a screen reader to re-read
  function sizeName(z) { return z.replace("-", " "); }
  function list(a, join) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + join + " " + a[a.length - 1]; }
  var G = document.querySelector("script[data-guides]"); G = G && JSON.parse(G.textContent);

  var FIT = { fits: "Rent is within % of your income", budget: "Rent is over this landlord's % limit", askrent: "Rent is over % of your income: ask", income: "Over the income limit",
    size: "Home size may not suit you", asksize: "Ask about home size", blocked: "Outside the usual rules" };
  function fitPill(pill, el, me) {  // how the scheme el fits the household me: its colour, words and longer explanation
    var need = {};
    el.dataset.need.split(" ").forEach(function (p) { var kv = p.split(":"); if (kv[1]) need[kv[0]] = Math.min(need[kv[0]] || Infinity, +kv[1]); });
    var L = G.landlords.filter(function (l) { return l.id === el.dataset.landlord; })[0] || {};
    var f = schemeFit(me, { cap: +el.dataset.cap, need: need, sizes: L.sizes, firm: L.firm }, G.usual.sizes);
    pill.className = "crx-pill crx-pill-" + f;
    put(pill, FIT[f].replace("%", el.dataset.pct + "%"));
    pill.title = { fits: "That's not approval: the landlord decides.", budget: "For every home size that suits you.",
      askrent: "Some landlords accept that if you can show two years of paying as much.", income: "Your net household income is over this scheme's " + eur.format(+el.dataset.cap) + " limit.",
      size: "By this landlord's own guide to who each home size suits.", asksize: "We don't have this landlord's guide, and the usual one doesn't match its homes to your household.", blocked: "From your answers in the checker." }[f];
  }

  // The checklist (/cost-rental/how-to-apply/): the same paper can be on several landlords' lists, so its ticks move together.
  // Ticks are kept by id, including ones for papers not on this page.
  var ticks = kept(DOCS) || [], papers = document.querySelectorAll("[data-papers]");
  function ready() {
    document.querySelectorAll("[data-docs-count]").forEach(function (el) {
      var ids = el.dataset.docsCount.trim().split(" "), n = ids.filter(function (id) { return ticks.indexOf(id) > -1; }).length;
      el.textContent = n + " of " + ids.length + " ready";
    });
  }
  papers.forEach(function (box) {
    box.querySelectorAll("input").forEach(function (b) { b.checked = ticks.indexOf(b.value) > -1; b.disabled = false; });
    box.addEventListener("change", function (e) {
      ticks = ticks.filter(function (id) { return id !== e.target.value; }).concat(e.target.checked ? [e.target.value] : []);
      document.querySelectorAll('[data-papers] input[value="' + e.target.value + '"]').forEach(function (b) { b.checked = e.target.checked; });
      keep(DOCS, ticks.length ? ticks : null); ready();
    });
  });
  document.querySelectorAll("[data-docs-reset]").forEach(function (b) {
    b.hidden = false;
    b.addEventListener("click", function () {
      ticks = []; keep(DOCS, null); ready();
      document.querySelectorAll("[data-papers] input").forEach(function (x) { x.checked = false; });
    });
  });
  ready();
  function openLandlord() {  // /cost-rental/how-to-apply/#circle opens Circle's list
    var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (el && el.matches("details")) { el.open = true; go(el); }
  }
  if (papers.length) { openLandlord(); addEventListener("hashchange", openLandlord); }

  // The eligibility checker (/cost-rental/eligibility/): the result updates as you answer. On phones it shows one question at a time.
  document.querySelectorAll("[data-cost-rental]").forEach(function (form) {
    var R = JSON.parse(form.dataset.rules), T = JSON.parse(form.dataset.tax), LOW = JSON.parse(form.dataset.lowest);
    var $ = function (s) { return form.querySelector(s); }, out = $("[data-result]"), taxbox = $("[data-taxbox]"), steps = form.querySelectorAll(".crx-step");
    var touched = false, last = null, result = null, at = 0, phone = matchMedia("(max-width: 640px)");
    if (!T) $("[data-gross-option]").hidden = true;  // no tax rates exported: offer take-home pay only
    function val(name) { var el = form.elements[name]; return el ? el.value : ""; }
    function digits(name) { return val(name).replace(/\D/g, ""); }
    function checked(name) { var el = form.querySelector("input[name=" + name + "]:checked"); return el ? el.value : ""; }
    function count(name) {  // the − / + boxes, kept within their range
      var el = form.elements[name], n = Math.round(+el.value);
      return Math.min(+el.max, Math.max(+el.min, isNaN(n) ? +el.min : n));
    }
    function money(el) {  // "40000" shows as "40,000" while you type; the cursor stays after the same digit
      var pos = el.selectionStart == null ? el.value.length : el.selectionStart;
      var before = el.value.slice(0, pos).replace(/\D/g, "").length;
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
    }
    function placePills() { form.querySelectorAll(".has-ind").forEach(function (b) { b._place(false); }); }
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
    var LEFT = { where: "where the home is", living: "whether everyone lives in Ireland", income: "at least one income", owns: "property", support: "housing support" };
    var OUT = { living: "Everyone who would live there must already be living in Ireland when you apply. You can apply once you all do.",
      owns: "Someone in the household owns a property. Landlords ask that nobody does.",
      support: "The household gets social housing support, such as HAP or Rent Supplement. Landlords ask that you don't." };
    var ASK = { living: "Check that everyone will be living in Ireland on the day you apply, and ask the landlord what proof it takes.",
      owns: "Ask the landlord about the property. The LDA counts one in Ireland or elsewhere.",
      support: "Ask your council whether a payment you get counts as social housing support.",
      size: "No landlord's guide that we've read covers a household like yours, so ask which home size you can apply for." };
    var VERDICT = { likely: "You look likely to meet the usual rules.", ask: "You may meet the usual rules. Ask the landlord first.", outside: "You look to be outside the usual rules." };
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
      var r = result = assess({ where: where, living: checked("living"), adults: n, couple: couple, children: kids, any: any, nets: nets, estimated: gross,
        owns: checked("owns"), support: checked("support") }, R, G, LOW);
      var nothing = r.left.length === 5, about = gross ? "about " : "", place = where === "dublin" ? "in Dublin" : "outside Dublin";
      out.dataset.state = nothing ? "empty" : r.state;
      put($("[data-verdict]"), nothing ? "Answer the questions and your result appears here." : VERDICT[r.state] || "Still to answer: " + list(r.left.map(function (k) { return LEFT[k]; }), "and") + ".");
      $("[data-body]").hidden = $("[data-parts]").hidden = nothing;
      $("[data-notyes]").hidden = r.state !== "likely" && r.state !== "ask";
      var why = r.out.map(function (k) { return OUT[k] || "Your " + (gross ? "estimated " : "") + "net household income, " + eur.format(r.net) + ", is " + eur.format(-r.room) + " over the " + eur.format(r.cap) + " limit " + place + ". Check that you left out payments that don't count."; })
        .concat(r.ask.map(function (k) { return ASK[k] || "Your estimated net income, " + eur.format(r.net) + ", is too close to the " + eur.format(r.cap) + " limit " + place + " to be sure. Work it out from your payslips."; }));
      var whyList = $("[data-reasons]"), text = why.join("|");
      if (whyList.dataset.text !== text) { whyList.dataset.text = text; whyList.textContent = ""; why.forEach(function (w) { var li = document.createElement("li"); li.textContent = w; whyList.appendChild(li); }); }
      whyList.hidden = !why.length;
      form.querySelectorAll("[data-rule]").forEach(function (li) {  // the general rules, one by one
        var k = li.dataset.rule, st = k === "income" && !where ? "left" : ["out", "ask", "left"].filter(function (x) { return r[x].indexOf(k) > -1; })[0] || "met";
        li.dataset.is = st; put(li.querySelector("b"), { met: "Fits", out: "Doesn't fit", ask: "Ask first", left: "Not answered" }[st]);
      });
      // money: only once there's an income
      $("[data-netrow]").hidden = $("[data-rent]").hidden = !any;
      if (any) {
        put($("[data-net]"), about + eur.format(r.net) + (where ? ", " + (r.room < 0 ? eur.format(-r.room) + " over" : eur.format(r.room) + " under") + " the " + eur.format(r.cap) + " limit " + place : ""));
        var meter = $("[data-meter]"); meter.hidden = !where;
        if (where) { var scale = Math.max(r.cap * 1.25, r.net * 1.08); $("[data-fill]").style.width = r.net / scale * 100 + "%"; $("[data-capmark]").style.left = r.cap / scale * 100 + "%"; meter.classList.toggle("is-over", r.room < 0); }
        put($("[data-maxrent]"), eur.format(r.maxRent) + " a month");
        put($("[data-more]"), G.landlords.filter(function (l) { return l.pct > R.afford_pct; }).map(function (l) { return l.name + " goes up to " + l.pct + "%: " + eur.format(Math.floor(r.net * l.pct / 1200)) + "."; }).join(" "));
        $("[data-low]").hidden = !r.low;
        if (r.low) put($("[data-low-text]"), "The lowest rent we've listed " + place + " for your home sizes is " + eur.format(r.least) + " a month.");
      }
      put($("[data-sizes]"), r.usual.length ? list(r.usual.map(sizeName), "or") : r.some.length ? "Depends on the landlord" : "Ask the landlord");
      put($("[data-sizes-more]"), r.some.length ? "Some landlords also allow: " + list(r.some.map(sizeName), "or") + "." : "");
      last = any ? { net: r.net, adults: n, couple: couple, children: kids, estimated: gross,
        blocked: r.out.some(function (k) { return k !== "income"; }) } : null;
      if (touched) { var s = answers(), q = encodeAnswers(s); keep(KEY, q ? { answers: s, result: last, saved: Date.now() } : null); }
      $("[data-need]").hidden = true;
      matches();
    }
    function matches() {  // the homes open now or soon, each against these answers
      var box = $("[data-matches]"), n = 0, now = Date.now();
      box.hidden = !last;
      box.querySelectorAll("[data-scheme]").forEach(function (li) {
        var d = li.dataset, st = schemeStatus(+d.opens, +d.closes, d.fixed, now, +d.until), soon = st === "opening_soon";
        li.hidden = !soon && st !== "accepting_applications";
        if (li.hidden) return;
        n++;
        put(li.querySelector("[data-when]"), soon ? "Opens " + whenText(+d.opens, d.opensLabel, now) : +d.closes ? "Closes " + whenText(+d.closes, d.closesLabel, now) : "Closing date not announced");
        if (last) fitPill(li.querySelector("[data-fit-pill]"), li, last);
      });
      var none = $("[data-no-matches]"); none.hidden = n > 0; put(none, n ? "" : none.dataset.none);
    }
    // phones: one question at a time, then the result. CSS does the hiding (.is-now, data-at), only on narrow screens.
    var STEP = ["where", "living", "", "income", "owns", "support"];  // what each question fills in (who would live there always has an answer)
    function step(i, focus) {
      at = i;
      form.dataset.at = i < steps.length ? i + 1 : "done";
      steps.forEach(function (f, k) { f.classList.toggle("is-now", k === i); });
      put($("[data-stepno]"), "Question " + Math.min(i + 1, steps.length) + " of " + steps.length);
      $("[data-back]").disabled = i === 0;
      put($("[data-next]"), i === steps.length - 1 ? "See my result" : "Continue");
      $("[data-need]").hidden = true;
      placePills();
      if (!focus) return;
      var target = i < steps.length ? steps[i].querySelector("legend") : out;
      target.tabIndex = -1; target.focus({ preventScroll: true }); go(form);
    }
    $("[data-back]").addEventListener("click", function () { step(at - 1, true); });
    $("[data-next]").addEventListener("click", function () {
      if (STEP[at] && result.left.indexOf(STEP[at]) > -1) { $("[data-need]").hidden = false; return; }
      step(at + 1, true);
    });
    $("[data-again]").addEventListener("click", function () { if (phone.matches) step(0, true); else { steps[0].querySelector("input").focus(); go(form); } });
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
    form.addEventListener("submit", function (e) {  // Enter in a box: on phones the next question, otherwise the result
      e.preventDefault(); show();
      if (phone.matches && at < steps.length) $("[data-next]").click(); else { out.focus({ preventScroll: true }); go(out); }
    });
    $("[data-copy]").addEventListener("click", function () {
      var link = location.origin + location.pathname + "#" + encodeAnswers(answers());
      var done = function () { toast("Link copied. It opens this result with your answers filled in: share it only with people you trust."); };
      var fail = function () { window.prompt("Copy this link to your result:", link); };
      if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, fail); else fail();
    });
    $("[data-clear]").addEventListener("click", function () {
      form.reset(); keep(KEY, null); touched = false; unhash();
      show(); step(0, true);
      toast("Your answers are cleared from this browser.");
    });
    function begin() { show(); step(result.left.length ? Math.max(0, STEP.findIndex(function (k) { return result.left.indexOf(k) > -1; })) : steps.length); }  // carry on where answers stop
    var mine = fresh(kept(KEY), Date.now());
    if (!mine) keep(KEY, null);  // none, or over 90 days old
    if (!opened() && mine) apply(mine.answers);
    begin();
    addEventListener("hashchange", function () { if (opened()) begin(); });  // another shared link opened in this tab
    commands.push({ k: "Checker", t: "Copy a link to my result", x: "share bookmark url", run: function () { $("[data-copy]").click(); } },
      { k: "Checker", t: "Clear my answers", x: "reset forget delete", run: function () { $("[data-clear]").click(); } });
  });

  // The home list and its filters (/cost-rental/), and each scheme page. Without JavaScript the pages still show each
  // status, date and the answer at the top as of the last site build, which happens when a scheme opens, closes or goes stale.
  var lists = {}, board = document.querySelector("[data-board]"), filters = document.querySelector("[data-filters]");
  var saved = fresh(kept(KEY), Date.now()), me = saved && saved.result, FILTERS = "cr-filters", CURRENT = ["open", "soon", "check", "paused"], OLD = ["closed", "archive"], ARCHIVE = 60 * DAY;
  var toggle = document.querySelector("[data-filters-toggle]"), sort = document.querySelector("[data-sort]");
  var LIST = { accepting_applications: "open", opening_soon: "soon", verification_required: "check", temporarily_unavailable: "paused" };  // others: closed
  document.querySelectorAll("[data-list]").forEach(function (ul) { lists[ul.dataset.list] = ul; });
  function rows(key) { return Array.prototype.slice.call(lists[key].querySelectorAll("[data-scheme]")); }

  function filter() {
    var f = filters.elements, c = f.county.value, z = f.size.value, show = f.show.value, on = !!(c || z || show), seen = {}, total = {};
    var order = { rent: function (a, b) { return a.dataset.rent - b.dataset.rent; }, "new": function (a, b) { return a.dataset.added < b.dataset.added ? 1 : -1; } }[f.sort.value]
      || function (a, b) { return (+a.dataset.closes || Infinity) - (+b.dataset.closes || Infinity) || 0; };  // no closing date: last
    CURRENT.concat(OLD).forEach(function (k) {
      var all = rows(k), old = OLD.indexOf(k) > -1;
      if (!old) all.sort(order).forEach(function (li, i) { if (lists[k].children[i] !== li) lists[k].insertBefore(li, lists[k].children[i] || null); });
      all.forEach(function (li) { li.hidden = (!!c && li.dataset.county !== c) || (!!z && (" " + li.dataset.sizes + " ").indexOf(" " + z + " ") < 0); });
      total[k] = all.length; seen[k] = all.filter(function (li) { return !li.hidden; }).length;
      document.querySelector('[data-count="' + k + '"]').hidden = !all.length;  // the sentence below already says there are none
      put(document.querySelector('[data-count="' + k + '"]'), seen[k] < all.length ? seen[k] + " of " + all.length : String(all.length));
    });
    var closed = seen.closed + seen.archive;
    CURRENT.forEach(function (k) {
      var empty = document.querySelector('[data-empty="' + k + '"]'), hid = total[k];
      empty.hidden = seen[k] > 0;
      var past = k === "open" && (c || z) && closed ? " " + closed + " closed " + (closed === 1 ? "scheme matches" : "schemes match") + " your filters: see below for past rents." : "";
      put(empty, seen[k] ? "" : hid ? "None match your filters. " + (hid === 1 ? "1 scheme is" : hid + " schemes are") + " hidden: clear the filters to see " + (hid === 1 ? "it." : "them.") + past
        : k === "open" && stale(Date.now()) ? "We can't say whether any homes are open: our robot hasn't been able to read the official listing for over two days. Look at newstarterhomes.ie."
        : empty.dataset.none + past);
      document.querySelector('[data-group="' + k + '"]').hidden = (show === "open" && k !== "open") || (!total[k] && !empty.dataset.none);
    });
    document.querySelector('[data-fold="archive"]').hidden = !total.archive;
    sort.hidden = rows("open").length < 4;
    filters.parentNode.querySelector("[data-filters-clear]").hidden = !on;
    put(document.querySelector("[data-said]"), seen.open + " accepting applications" + (show === "open" ? "" : ", " + seen.soon + " opening soon" + (seen.check ? ", " + seen.check + " to verify" : "") + (seen.paused ? ", " + seen.paused + " paused" : ""))
      + (show === "all" ? ", " + closed + " closed" : "") + (on ? ", with your filters" : "") + ".");
    // the chosen filters, each with its own way to remove it
    var picked = ["county", "size", "show"].filter(function (k) { return f[k].value; }), chips = document.querySelector("[data-chips]"), key = picked.map(function (k) { return f[k].value; }).join("|");
    put(toggle, picked.length ? "Filter homes (" + picked.length + " on)" : "Filter homes");
    chips.hidden = !picked.length;
    if (chips.dataset.key === key) return;
    chips.dataset.key = key; chips.textContent = "";
    picked.forEach(function (k) {
      var b = document.createElement("button"), words = f[k].options[f[k].selectedIndex].text;
      b.type = "button"; b.className = "crx-chip"; b.dataset.drop = k; b.textContent = words + " \u00d7"; b.setAttribute("aria-label", "Remove filter: " + words);
      chips.appendChild(b);
    });
  }
  function stale(now) { var read = document.querySelector("[data-read]"); return !read || now - read.dataset.read > 2 * DAY; }
  function fits() {  // how each scheme fits the answers saved by the checker: only while there's something to apply for
    document.querySelectorAll("[data-list] [data-scheme]").forEach(function (el) {
      var pill = el.querySelector("[data-fit-pill]"), state = el.dataset.state;
      pill.hidden = !me || (state !== "accepting_applications" && state !== "opening_soon");
      if (pill.hidden) return;
      fitPill(pill, el, me);
    });
    var hh = document.querySelector("[data-household]");
    hh.hidden = !me;
    if (me) put(hh.querySelector("[data-household-text]"), "Compared with your answers: " + me.adults + (me.adults === 1 ? " adult" : " adults") +
      (me.children ? ", " + me.children + (me.children === 1 ? " child" : " children") : "") + ", " + eur.format(me.net) + (me.estimated ? " estimated" : "") + " net a year.");
  }
  function answer(now) {
    var facts = function (k) { return rows(k).map(function (el) { var d = el.dataset; return { name: d.name, opens: +d.opens, closes: +d.closes, opensLabel: d.opensShort, closesLabel: d.closesShort }; }); };
    var text = answerText(facts("open"), facts("soon"), facts("closed").concat(facts("archive")), now), box = document.querySelector("[data-answer]"), read = document.querySelector("[data-read]");
    var counties = {}; rows("open").forEach(function (el) { counties[el.dataset.county] = 1; });
    put(document.querySelector('[data-fact="open"]'), String(rows("open").length)); put(document.querySelector('[data-fact="counties"]'), String(Object.keys(counties).length));
    put(box.querySelector("strong"), text[0]); put(box.lastChild, " " + text[1]);
    var cta = document.querySelector("[data-cta]"), none = !rows("open").length;  // nothing open: the checker is the main button
    document.querySelector("[data-if-any]").hidden = none; cta.querySelector("[data-if-open]").hidden = none; cta.querySelector("[data-if-none]").hidden = !none; cta.querySelector("[data-cta-check]").classList.toggle("btn-accent", none);
    if (read) {
      var at = +read.dataset.read, day = dayText(irishDay(at), now);
      put(read, day.replace(/^on /, "").replace(/^[ty]/, function (x) { return x.toUpperCase(); }) + " at " + new Intl.DateTimeFormat("en-IE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Dublin" }).format(at));
      var warn = document.querySelector("[data-stale]"); warn.hidden = !stale(now);
      put(warn, stale(now) ? "Our robot hasn't been able to read the official listing since " + day.replace(/^on /, "") + ", so a new scheme could be missing. Look at newstarterhomes.ie too." : "");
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
      if (el.closest("[data-matches]")) return;  // the checker keeps its own short list: matches()
      var d = el.dataset, opens = +d.opens, closes = +d.closes, st = schemeStatus(opens, closes, d.fixed, now, +d.until), was = d.state;
      var $ = function (n) { return el.querySelector("[data-" + n + "]"); }, open = st === "accepting_applications", over = st === "closed" || st === "fully_allocated";
      d.state = st;
      if (was !== st) {
        put($("badge"), STATUS[st]); $("badge").className = "cr-badge cr-" + st;
        var link = $("official");
        link.href = open ? d.apply : d.source; link.className = open ? "btn btn-accent" : "btn";
        put($("official-text"), open ? "View official application" : "See the official page");
        put($("host-note"), open ? "Opens " + d.host : "");
        if (st === "verification_required") { put($("why"), $("why").dataset.text); $("why").hidden = false; }
      }
      var ahead = st === "opening_soon" ? opens : over ? 0 : closes, when = st === "opening_soon" ? "Opens " + whenText(opens, d.opensLabel, now)
        : closes ? (over ? "Closed " : "Closes ") + (over && closes > now ? "early" : whenText(closes, d.closesLabel, now)) : over ? "Closed" : "Closing date not announced";
      put($("when"), when);
      var due = open && closes ? dueText(closes, now) : ["", ""];
      put($("due"), due[1]); $("due").dataset.due = due[0];
      put($("left"), ahead > now && ahead - now <= DAY && (open || st === "opening_soon") ? timeLeft(ahead - now) + (open ? " left" : " to go") : "");
      $("proof").dataset.fresh = /^on/.test(dayText(d.checked, now)) ? "" : "1";
      put($("proof"), (d.robot ? (open ? "Confirmed on the official listing by our robot " : "Last checked by our robot ") : "Added by a person, last checked ") + dayText(d.checked, now));
      var home = lists[LIST[st] || (closes && now - closes > ARCHIVE ? "archive" : "closed")];  // on /cost-rental/: move the row to its new list
      if (home && el.parentNode !== home) home.insertBefore(el, over && home === lists.closed ? home.firstChild : null);
      var ics = $("ics"), r = ics && reminder(el);
      if (ics) { ics.hidden = !r; if (r) put(ics, r.button); }
    });
    if (board) { filter(); fits(); answer(now); }
  }
  if (board) {
    var F = filters.elements, offered = {};
    FILTER_KEYS.forEach(function (k) { offered[k] = Array.prototype.map.call(F[k].options, function (o) { return o.value; }); });
    // a link with filters in it wins over the ones this browser remembers
    var usePick = function (pick) { FILTER_KEYS.forEach(function (k) { F[k].value = offered[k].indexOf(pick[k]) > -1 ? pick[k] : ""; }); };
    var openOld = function () { if (F.show.value === "all") document.querySelectorAll("[data-fold]").forEach(function (d) { d.open = true; }); };
    var changed = function () {
      var pick = {}, any = false;
      FILTER_KEYS.forEach(function (k) { pick[k] = F[k].value; any = any || !!pick[k]; });
      keep(FILTERS, any ? pick : null);
      var q = filterQuery(pick, location.search);
      if (q !== location.search.slice(1)) try { history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) {}
      openOld(); filter();
    };
    usePick(filtersFrom(location.search, offered) || kept(FILTERS) || {});
    changed();
    filters.addEventListener("change", changed);
    sort.addEventListener("change", changed);  // it sits outside the form, beside the list
    filters.addEventListener("submit", function (e) { e.preventDefault(); });
    toggle.addEventListener("click", function () {
      toggle.setAttribute("aria-expanded", filters.classList.toggle("is-open"));
    });
    var back = function () { (toggle.offsetParent ? toggle : F.county).focus(); };  // the button just used is gone
    document.querySelector("[data-chips]").addEventListener("click", function (e) {
      var b = e.target.closest("[data-drop]");
      if (b) { F[b.dataset.drop].value = ""; changed(); back(); }
    });
    board.querySelector("[data-filters-clear]").addEventListener("click", function () {
      F.county.value = F.size.value = F.show.value = ""; changed(); back();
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
