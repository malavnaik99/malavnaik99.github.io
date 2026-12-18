// Test of the India–EU Lead Finder's ranking (assets/india-eu-trade.js) for every one of the 336 picker choices:
// 4 visitor types × 12 sector choices (any + 11) × 7 needs (anything + 6). The deploy runs it before building the site:
//   node scripts/trade_finder_test.js
// Each choice must give 3 to 5 sources, none twice, all for that visitor type, exact matches first, and a trade fair
// first only when asked for or when it's the only source made for that sector. The browser test is trade_finder_browser_test.js.
var fs = require("fs"), path = require("path");
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "india-eu-trade.js"), "utf8").split("if (typeof document")[0]); // trRank, trPick

var assert = require("assert"), dir = path.join(__dirname, "..", "_data", "india_eu_trade");
var S = require(path.join(dir, "sources.json")), SEC = require(path.join(dir, "sectors.json"));
var items = S.sources, n = 0;
var sectors = [""].concat(SEC.sectors.map(function (s) { return s.id; })), needs = [""].concat(S.needs.map(function (x) { return x.id; }));
S.roles.forEach(function (r) { sectors.forEach(function (sec) { needs.forEach(function (need) {
  var st = { role: r.id, sector: sec, need: need }, res = trPick(items, st), p = res.picked, at = " for " + JSON.stringify(st);
  n++;
  assert.ok(p.length >= 3 && p.length <= 5, "3 to 5 results" + at + ", got " + p.length);
  assert.strictEqual(new Set(p).size, p.length, "no source twice" + at);
  p.forEach(function (i) { assert.ok(items[i].roles.indexOf(r.id) > -1, items[i].id + " is not for this visitor type" + at); });
  p.slice(0, res.exact).forEach(function (i) {
    var it = items[i];
    assert.ok(!sec || it.sectors.indexOf(sec) > -1 || it.sectors.indexOf("all") > -1, it.id + " shown as an exact match but not for this sector" + at);
    assert.ok(!need || it.needs.indexOf(need) > -1, it.id + " shown as an exact match but not for this need" + at);
  });
  // With "Anything", a trade fair comes first only when no other source for this visitor is made for the chosen sector.
  var fair = function (it) { return it.needs.length === 1 && it.needs[0] === "fair"; }, top = items[p[0]];
  if (!need && fair(top)) assert.ok(sec && top.sectors.indexOf(sec) > -1 && !items.some(function (it) {
    return !fair(it) && it.roles.indexOf(r.id) > -1 && it.sectors.indexOf(sec) > -1; }), "a trade fair came first" + at);
}); }); });
assert.strictEqual(n, S.roles.length * sectors.length * needs.length);
console.log("India–EU Lead Finder self-test passed: " + n + " picker choices, each gives 3 to 5 right sources.");
