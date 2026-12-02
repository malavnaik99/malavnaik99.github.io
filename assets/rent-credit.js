// Rent Tax Credit estimate for /rent-tax-credit/: 20% of the rent paid in the year, capped at the official maximum.
// Rules from revenue.ie (the "how much can you claim" page): the credit is the lowest of 20% of rent paid, the maximum,
// and the Income Tax you pay. This page can't know your tax bill, so it shows the first two and says so.
// The rate and maximum come from _data/ireland_rates.json (passed in by the page), never typed here.
// Self-test (the deploy runs it):   node assets/rent-credit.js --test
function rentCredit(monthlyRent, ratePct, max) {
  var yearly = Math.max(0, Number(monthlyRent) || 0) * 12;
  return Math.min(Math.round(yearly * ratePct) / 100, max);  // cents-exact, then capped
}

if (typeof module !== "undefined" && process.argv.indexOf("--test") > -1) {
  var assert = require("assert");
  assert.strictEqual(rentCredit(400, 20, 1150), 960);          // €4,800 a year × 20%
  assert.strictEqual(rentCredit(1000, 20, 1150), 1150);        // €2,400 would be over the cap: capped
  assert.strictEqual(rentCredit(479.17, 20, 1150), 1150);      // just past the €5,750 a year that reaches the cap
  assert.strictEqual(rentCredit(479, 20, 1150), 1149.6);       // just under it
  assert.strictEqual(rentCredit(1000, 20, 2300), 2300);        // jointly assessed couple's cap
  assert.strictEqual(rentCredit(0, 20, 1150), 0);
  assert.strictEqual(rentCredit(-50, 20, 1150), 0);            // nonsense input never goes negative
  assert.strictEqual(rentCredit("", 20, 1150), 0);             // an empty box
  console.log("Rent Tax Credit self-test passed.");
} else if (typeof document !== "undefined") {
  document.querySelectorAll("[data-rent-credit]").forEach(function (form) {
    var rate = +form.dataset.rate, single = +form.dataset.single, couple = +form.dataset.couple;
    var rent = form.querySelector("input"), out = form.querySelector("output");
    var eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
    function show() {
      var max = form.querySelector("input[name=who]:checked").value === "couple" ? couple : single;
      var c = rentCredit(rent.value, rate, max);
      out.textContent = !(rent.value > 0) ? "Enter your monthly rent." :
        "Up to " + eur.format(c) + " for the year" + (c >= max ? " (the maximum)" : "") +
        ", if you pay at least that much Income Tax.";
    }
    form.addEventListener("input", show);
    form.addEventListener("submit", function (e) { e.preventDefault(); show(); });
    show();
  });
}
