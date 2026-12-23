// Test of the India–EU Partner Finder's ranking (assets/india-eu-trade.js) for every picker choice:
// each kind of visitor × (any sector + 11) × (anything + the needs that visitor is offered). The deploy runs it before building the site:
//   node scripts/trade_finder_test.js
// Every place shown must be for that visitor and never made for another sector; exact answers must serve the need; an answer may be
// short (even one place), but never empty, and when nothing fits it must say so (exact 0) with general places only.
// The browser test is trade_finder_browser_test.js.
var fs = require("fs"), path = require("path");
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "india-eu-trade.js"), "utf8").split("if (typeof document")[0]); // trFor, trRank, trPick

var assert = require("assert"), dir = path.join(__dirname, "..", "_data", "india_eu_trade");
var S = require(path.join(dir, "sources.json")), SEC = require(path.join(dir, "sectors.json"));
var items = S.sources, n = 0, none = [], thin = 0, shown = {}, sectors = [""].concat(SEC.sectors.map(function (s) { return s.id; }));
var fair = function (it, role) { var b = trFor(it, role); return b.needs.length === 1 && b.needs[0] === "fair"; };
S.roles.forEach(function (r) { sectors.forEach(function (sec) { [""].concat(r.needs).forEach(function (need) {
  var st = { role: r.id, sector: sec, need: need }, res = trPick(items, st), p = res.picked, at = " for " + JSON.stringify(st);
  n++;
  assert.ok(p.length >= 1 && p.length <= 5, "1 to 5 places" + at + ", got " + p.length);
  assert.strictEqual(new Set(p).size, p.length, "no place twice" + at);
  assert.ok(res.exact === p.length || res.exact === 0, "exact and general places are never mixed" + at);
  p.forEach(function (i) {
    var it = items[i], b = trFor(it, r.id);
    shown[it.id] = 1;
    assert.ok(b, it.id + " is not for this visitor" + at);
    assert.ok(!sec || it.sectors.indexOf(sec) > -1 || it.sectors.indexOf("all") > -1, it.id + " is made for another sector" + at);
    assert.ok(!need || !res.exact || b.needs.indexOf(need) > -1, it.id + " doesn't serve this need" + at);
  });
  // Anything that fits and is made for the sector must be shown before places that cover every sector.
  var own = function (i) { return sec && items[i].sectors.indexOf(sec) > -1; };
  if (need && res.exact) p.forEach(function (i, k) { if (k && own(i)) assert.ok(own(p[k - 1]), "a general place came before one made for the sector" + at); });
  // With "Anything", a trade fair never comes before a year-round place made for that sector.
  if (!need) p.forEach(function (i, k) { if (k && own(i) && !fair(items[i], r.id)) assert.ok(own(p[k - 1]) && !fair(items[p[k - 1]], r.id), "a trade fair came before a year-round place" + at); });
  if (!sec) p.forEach(function (i, k) { if (k && items[i].sectors[0] === "all") assert.ok(items[p[k - 1]].sectors[0] === "all", "one sector's place came before a general one with no sector chosen" + at); });
  if (!res.exact) none.push(JSON.stringify(st)); else if (res.exact === 1) thin++;
}); }); });
assert.strictEqual(n, S.roles.reduce(function (t, r) { return t + sectors.length * (r.needs.length + 1); }, 0));
var never = items.filter(function (it) { return !shown[it.id]; }).map(function (it) { return it.id; });
assert.deepStrictEqual(never, [], "these places can never be shown, so check their needs and sectors: " + never);
// The rules themselves, on a small made-up list: another sector's fair is never used as filler.
var toy = [{ sectors: ["pharma"], for: [{ roles: ["a"], needs: ["fair"] }] }, { sectors: ["all"], for: [{ roles: ["a"], needs: ["market"] }] }];
assert.deepStrictEqual(trPick(toy, { role: "a", sector: "leather", need: "fair" }), { picked: [1], exact: 0 });
assert.deepStrictEqual(trPick(toy, { role: "a", sector: "pharma", need: "fair" }), { picked: [0], exact: 1 });
console.log("India–EU Partner Finder self-test passed: " + n + " picker choices, every place shown fits the visitor and the sector. " + thin + " choices have one place, " + none.length + " have none that fits exactly" + (none.length ? ": " + none.join(" ") : "") + ".");
