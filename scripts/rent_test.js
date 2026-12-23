// Browser test of the rent tool (/rent/), run by hand before publishing a change to it:
//   1. 40 saved links (?area=&beds=&compare=&budget=) show the figure and period in data/rent/rents.json, and keep their address
//   2. a figure over two years old says so and shows no share of pay; old Dublin district totals link to the district's page
//   3. the visitor's own pay changes the answer but never reaches the address
//   4. the rent box for other websites (/rent/embed/) marks old figures
//   5. search, compare, sharing, limit and error messages work, by keyboard too
//   6. if the data file fails, or without JavaScript, Dublin's figure and all 26 counties are still there
//   7. nothing sticks out sideways from 320 to 1440 px, in both themes, and the rent is on the first screen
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
        const w = document.getElementById("rentWhen");  // the page before December 2026 had no rentWhen: its rentWhere held the period too
        return { rent: t("rentNow"), where: t("rentWhere") + (w && !w.closest("[hidden]") ? ", " + w.textContent : ""), changes: (t("rentChanges").match(/€[\d,]+|\d+%/g) || []).sort().join(" "), finder: t("finderList"), count: t("finderCount"), url: location.search,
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
  await page.click("#beds label:nth-child(3)");
  ok(!page.url().includes("4500"), `pay is in the address: ${page.url()}`);
  ok((await page.textContent("#affordHow")).includes(D.income.tax_text), "the tax wording doesn't come from the data");
  console.log("3. Own pay checked.");

  for (const [id, old] of [["dublin-8", true], ["dublin", false]]) {
    await page.goto(`${base}/rent/embed/?area=${id}`); await page.waitForSelector("#rent small");
    ok((await page.textContent("#meta")).startsWith("Not current") === old, `rent box for ${id}`);
  }
  console.log("4. Rent box checked.");

  // 5. The controls. Dublin, everyone's own pay of €4,500.
  const text = (id) => page.textContent("#" + id), q = () => new URL(page.url()).searchParams;
  await page.goto(base + "/rent/"); await page.waitForSelector("#place:enabled");
  await page.fill("#place", "ranel"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  ok(q().get("area") === "ranelagh-dublin-6" && (await text("rentWhere")).startsWith("Ranelagh"), `search by keyboard went to ${page.url()}`);
  await page.fill("#place", "naas"); await page.click("#rentPick .btn");
  ok(q().get("area") === "naas-kildare", `Show rent went to ${page.url()}`);
  await page.fill("#place", "zzz"); await page.click("#rentPick .btn");
  ok((await page.isVisible("#placeError")) && q().get("area") === "naas-kildare" && (await page.getAttribute("#place", "aria-invalid")) === "true", "an unknown place should say so and change nothing");
  await page.fill("#place", "Dún Laoghaire"); await page.click("#placeList .o");
  ok(q().get("area") === "dun-laoghaire-dublin", `accents: ${page.url()}`);
  await page.fill("#place", "county dublin"); await page.keyboard.press("Enter");
  ok(q().get("area") === "dublin", `"county dublin" went to ${page.url()}`);
  for (const name of ["cork city", "leitrim"]) { await page.fill("#addPlace", name); await page.keyboard.press("Enter"); }
  ok(q().get("compare") === "cork-city,leitrim" && (await page.isDisabled("#addPlace")), `compare: ${page.url()}`);
  await page.click("#chips button"); ok(q().get("compare") === "leitrim", `removing a place: ${page.url()}`);
  await page.fill("#myPay", "€4,500"); await page.click("#people label:nth-child(2)"); await page.fill("#limit", "35");
  const got = await Promise.all(["affPct", "affLeft", "affMax"].map(text)), e = (v) => "€" + Math.round(v).toLocaleString("en-IE");
  ok(got.join() === [Math.round(D1 / 90) + "%", e(4500 - D1 / 2), e(1575)].join(), `two people, €4,500, 35%: ${got}`);
  for (const bad of ["0", "-5", "abc"]) { await page.fill("#myPay", bad); ok(await page.isVisible("#payError"), `pay "${bad}" should show an error`); }
  await page.fill("#myPay", "1000"); await page.click("#people label:nth-child(1)");
  ok((await text("affLeftText")).startsWith("short"), "rent above pay should say how much is missing");
  await page.fill("#budget", "0"); ok((await page.isVisible("#budgetError")) && !q().has("budget"), "budget 0 should show an error");
  await page.fill("#budget", "1,500"); ok(q().get("budget") === "1500" && !(await page.isVisible("#budgetError")), `budget: ${page.url()}`);
  await page.fill("#countyFind", "w"); ok((await page.$$eval(".rr-counties tbody tr", (r) => r.filter((x) => !x.hidden).length)) === 4, "four counties start with W");
  console.log("5. Controls and messages checked.");

  // 6. No data file, and no JavaScript.
  for (const js of [true, false]) {
    const c = await browser.newContext({ javaScriptEnabled: js }), p = await c.newPage(), what = js ? "without the data file" : "without JavaScript";
    await p.route("**/rents.json", (r) => r.abort()); await p.goto(base + "/rent/?area=cork"); await p.waitForTimeout(500);
    ok((await p.textContent("#rentWhere")).includes("Dublin") && (await p.textContent("#rentNow")).startsWith(e(D1)), `${what}: Dublin's figure is missing`);
    ok((await p.locator(".rr-counties tbody tr").count()) === 26 && !(await p.isVisible("#place")) && (await p.isVisible("#retry")) === js, `${what}: wrong parts showing`);
    await c.close();
  }
  console.log("6. Failed data and no JavaScript checked.");

  // 7. Layout.
  await Promise.all([[320, 640], [360, 740], [390, 844], [430, 932], [768, 1024], [1440, 900]].flatMap(([width, height]) => ["light", "dark"].map(async (colorScheme) => {
    const c = await browser.newContext({ viewport: { width, height }, colorScheme }), p = await c.newPage(), at = `${width}px ${colorScheme}`;
    for (const link of ["?area=south-circular-road-dublin-8&beds=2&compare=newtownmountkennedy-wicklow,dublin-8&budget=2000", ""]) {
      await p.goto(base + "/rent/" + link); await p.waitForSelector("#place:enabled");
      const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, bottom: document.getElementById("rentNow").getBoundingClientRect().bottom,
        out: [...document.querySelectorAll(".rr *")].filter((x) => x.offsetParent && !x.closest(".rr-hist, .sr-only") && x.getBoundingClientRect().right > innerWidth + 1).map((x) => x.id || x.className || x.tagName).slice(0, 4) }));
      ok(m.over <= 0 && !m.out.length, `${at} ${link}: sticks out sideways: ${m.over}px ${m.out}`);
      if (!link && height > 800) ok(m.bottom <= height, `${at}: the rent ends at ${Math.round(m.bottom)}px, below the first screen`);
    }
    await c.close();
  })));
  console.log("7. Six widths in both themes checked.");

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
