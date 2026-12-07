// Cost Rental eligibility estimate for /cost-rental/eligibility/. Indicative only: each landlord makes the decision.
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
  console.log("Cost Rental checker self-test passed.");
} else if (typeof document !== "undefined") {
  document.querySelectorAll("[data-cost-rental]").forEach(function (form) {
    var R = JSON.parse(form.dataset.rules), T = JSON.parse(form.dataset.tax);
    var out = form.querySelector("[data-result]"), adultsBox = form.querySelector("[data-adults]");
    if (!T) form.querySelector("[data-gross-option]").hidden = true;  // no tax rates exported: offer take-home pay only
    var eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
    function val(name) { var el = form.elements[name]; return el ? el.value : ""; }
    function checked(name) { var el = form.querySelector("input[name=" + name + "]:checked"); return el ? el.value : ""; }
    function showAdults() {  // one income box per adult; extra boxes are hidden and ignored
      var n = +val("adults"), gross = checked("kind") === "gross";
      adultsBox.querySelectorAll("[data-adult]").forEach(function (row, i) {
        row.hidden = i >= n;
        row.querySelector("[data-pension]").hidden = !gross;
      });
      form.querySelector("[data-couple-row]").hidden = n < 2;
    }
    function show() {
      showAdults();
      var n = +val("adults"), gross = checked("kind") === "gross", nets = [], any = false;
      for (var i = 0; i < n; i++) {
        var pay = val("pay" + i);
        if (pay !== "") any = true;
        nets.push(gross ? netFromGross(pay, val("pension" + i), T) : pay);
      }
      if (!any || !checked("where")) { out.innerHTML = "<p>Fill in where the home is and at least one income to see your result.</p>"; return; }
      var r = costRentalCheck({ dublin: checked("where") === "dublin", nets: nets, owns: checked("owns") === "yes",
        support: checked("support") === "yes", adults: n, couple: !!form.querySelector("input[name=couple]:checked"),
        children: +val("children") }, R);
      var why = { owns: "Someone in the household owns a property. Cost Rental is for households that don't own one (the LDA says in Ireland or elsewhere).",
        support: "The household gets social housing support (such as HAP or Rent Supplement). Cost Rental is for households that don't.",
        income: "Your estimated net household income of " + eur.format(r.net) + " is " + eur.format(-r.room) + " over the " + eur.format(r.cap) + " limit for this area." };
      var html = r.problems.length
        ? "<p class=\"cr-verdict cr-no\"><strong>From what you entered, you likely don't meet the rules yet.</strong></p><ul>" +
          r.problems.map(function (p) { return "<li>" + why[p] + "</li>"; }).join("") + "</ul>"
        : "<p class=\"cr-verdict cr-yes\"><strong>From what you entered, you appear to be within the main rules.</strong></p>" +
          "<p>Estimated net household income " + eur.format(r.net) + (gross ? " (estimated from gross pay)" : "") + ": " +
          eur.format(r.room) + " under the " + eur.format(r.cap) + " limit for this area.</p>";
      if (!r.problems.length || (r.problems.length === 1 && r.problems[0] === "income")) {
        html += "<p><strong>Rent you could pass the 35% test with:</strong> up to " + eur.format(r.maxRent) + " a month. " +
          "Landlords such as the LDA check that the rent is no more than " + R.afford_pct + "% of your net income.</p>";
      }
      html += "<p><strong>Home sizes that suit your household</strong> (LDA guidelines): " +
        (r.sizes.length ? r.sizes.join(", ") : "your household isn't covered by the LDA's guidelines, so ask the landlord before applying") + ".</p>";
      out.innerHTML = html;
    }
    form.addEventListener("input", show);
    form.addEventListener("change", show);
    form.addEventListener("submit", function (e) { e.preventDefault(); show(); out.focus(); });
    show();
  });
}
