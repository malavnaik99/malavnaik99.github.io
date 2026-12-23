// Browser test of the rent tool (/rent/), run by hand before publishing a change to it:
//   1. 40 saved links (?area=&beds=&compare=&budget=) show the figure and period in data/rent/rents.json, and keep their address
//   2. a figure over two years old says so and shows no share of pay; old Dublin district totals link to the district's page
//   3. the visitor's own pay changes the answer but never reaches the address
//   4. the rent box for other websites (/rent/embed/) marks old figures
// With a second address it also compares the same links there (e.g. the live site) and lists every figure that differs.
// Usage: build the site, serve it (python3 -m http.server 4000 -d _site), then
//   node scripts/rent_test.js http://localhost:4000 [https://malavnaik.com]
const { chromium } = require("playwright");
const [base, other] = [process.argv[2] || "http://localhost:4000", process.argv[3]].map((u) => u && u.replace(/\/$/, ""));
let failures = 0;
const ok = (good, m) => { if (!good) { failures++; console.log("FAIL: " + m); } };

const AREAS = ["dublin", "leitrim", "galway-city", "rathmines-dublin-6", "ballintemple-cork", "dublin-8", "monivea-galway"];
const LINKS = AREAS.flatMap((a) => ["all", "1", "2", "3", "4"].map((b) => `?area=${a}&beds=${b}`)).concat(
  "?area=galway-city&beds=2&compare=cork,leitrim&budget=1500", "?area=dublin&beds=all&budget=1500", "?budget=900", "?area=nowhere&beds=9", "");

// A new browser tab per link, four at a time; returns what each page shows.
async function read(browser, site) {
  const seen = {}, queue = LINKS.slice();
  await Promise.all([1, 2, 3, 4].map(async () => {
    const page = await browser.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (let q; (q = queue.shift()) !== undefined;) {
      await page.goto(site + "/rent/" + q, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.querySelector("#area option"));
      seen[q] = await page.evaluate(() => {
        const t = (id) => document.getElementById(id).textContent, note = document.getElementById("rentNote");
        return { rent: t("rentNow"), where: t("rentWhere"), changes: t("rentChanges"), finder: t("finderList"), count: t("finderCount"), url: location.search,
          note: note.hidden ? "" : note.textContent, link: note.querySelector("a") && note.querySelector("a").getAttribute("href"),
          afford: t("affordText"), meter: !document.getElementById("affordMeter").hidden };
      });
      ok(!errors.length, `${q}: ${errors.splice(0)}`);
    }
  }));
  return seen;
}

(async () => {
  const browser = await chromium.launch(), D = await (await fetch(base + "/data/rent/rents.json")).json(), P = D.periods, last = P.length - 1;
  const when = (p) => (p.endsWith("1") ? "January–June " : "July–December ") + p.slice(0, 4);
  const seen = await read(browser, base);
  for (const q of LINKS) {
    const s = seen[q], u = new URLSearchParams(q), id = D.rent[u.get("area")] ? u.get("area") : "dublin", beds = /^[1-4]$/.test(u.get("beds")) ? u.get("beds") : "all";
    const row = D.rent[id][beds] || [], i = row.findLastIndex((v) => v != null), old = i < last - 4, district = /^dublin-\d+w?$/.test(id);
    ok(s.rent === (i < 0 ? "Not published" : `€${row[i].toLocaleString("en-IE")} a month`), `${q}: shows ${s.rent}`);
    ok(i < 0 || s.where.endsWith(when(P[i])), `${q}: period reads "${s.where}"`);
    ok(new URLSearchParams(s.url).get("area") === id && new URLSearchParams(s.url).get("beds") === beds, `${q}: address became ${s.url}`);
    ok(!!s.note === i < last, `${q}: note "${s.note}"`);
    ok(s.meter === !old && /%/.test(s.afford) === !old, `${q}: share of pay for a figure from ${P[i]}: "${s.afford}"`);
    if (i >= 0 && i < last) ok(district === s.note.startsWith("Not a current figure") && (district ? s.link === `/rent/${id}/` : !s.link), `${q}: note "${s.note}"`);
  }
  for (const p of D.places.filter((p) => /^Dublin \d+W?$/.test(p.name))) ok((await fetch(`${base}/rent/${p.id}/`)).ok, `no page at /rent/${p.id}/`);
  console.log(`1–2. ${LINKS.length} saved links checked against the data.`);

  const page = await browser.newPage();
  await page.goto(base + "/rent/?area=dublin&beds=all"); await page.waitForSelector("#area option", { state: "attached" });
  await page.fill("#myPay", "4500");
  const mine = await page.textContent("#affordText"), D1 = D.rent.dublin.all[last];
  ok(mine.includes(`${Math.round(D1 / 45)}% of your take-home pay`), `own pay: "${mine}"`);
  await page.selectOption("#beds", "2");
  ok(!page.url().includes("4500"), `pay is in the address: ${page.url()}`);
  ok((await page.textContent("#affordHow")).includes(D.income.tax_text), "the tax wording doesn't come from the data");
  console.log("3. Own pay checked.");

  for (const [id, old] of [["dublin-8", true], ["dublin", false]]) {
    await page.goto(`${base}/rent/embed/?area=${id}`); await page.waitForSelector("#rent small");
    ok((await page.textContent("#meta")).startsWith("Not current") === old, `rent box for ${id}`);
  }
  console.log("4. Rent box checked.");

  if (other) {
    const there = await read(browser, other);
    let n = 0;
    for (const q of LINKS) for (const k of ["rent", "where", "changes", "finder", "count", "url"]) if (there[q][k] !== seen[q][k]) { n++; console.log(`DIFFERS ${q} ${k}: "${there[q][k].slice(0, 90)}" there, "${seen[q][k].slice(0, 90)}" here`); }
    console.log(`Compared with ${other}: ${n ? n + " figures differ (expected only after new data)" : "every figure, period, change, budget list and address is the same"}.`);
  }
  await browser.close();
  console.log(failures ? `${failures} FAILED` : "All passed.");
  process.exit(failures ? 1 : 0);
})();
