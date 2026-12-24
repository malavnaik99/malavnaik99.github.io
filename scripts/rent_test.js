// Browser test of the rent tool (/rent/), run by hand before publishing a change to it:
//   1. 40 saved links (?area=&beds=&compare=&budget=) show the figure and period in data/rent/rents.json, and keep their address
//   2. a figure over two years old says so and shows no share of pay; old Dublin district totals link to the district's page
//   3. the visitor's own pay changes the answer but never reaches the address
//   4. the rent box for other websites (/rent/embed/) marks old figures
//   5. search, compare, sharing, limit and error messages work, by keyboard too
//   6. if the data file fails, or without JavaScript, Dublin's figure and all 26 counties are still there
//   7. nothing sticks out sideways from 320 to 1440 px, in both themes, and the rent is on the first screen
//   8. the comparison, the budget list, the chart slider and the CSV file match the data
//   9. county, town and Dublin district pages fit every width
//  10. suggestions stay visible above a phone keyboard, section links don't hide headings, every control has a name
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
        return { rent: t("rentNow"), where: t("rentWhere") + (w && !w.closest("[hidden]") ? ", " + w.textContent : ""), changes: (t("rentChanges").match(/€[\d,]+|\d+%/g) || []).sort().join(" "), url: location.search,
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
  await page.fill("#budget", "1,500"); await page.waitForURL(/budget=1500/, { timeout: 5000 }).catch(() => {}); ok(q().get("budget") === "1500" && !(await page.isVisible("#budgetError")), `budget: ${page.url()}`);
  await page.fill("#countyFind", "w"); ok((await page.$$eval(".rr-counties tbody tr", (r) => r.filter((x) => !x.hidden).length)) === 4, "four counties start with W");
  for (const [typed, want] of [["D8", /Dublin 8/], ["d08", /Dublin 8/], ["galwya", /Galway/], ["maynoth", /Maynooth/], ["corkk city", /Cork City/]]) {
    await page.fill("#place", typed); const seen = (await page.$$eval("#placeList .o", (l) => l.map((x) => x.textContent))).join(" | "); ok(want.test(seen), `search "${typed}" suggests: ${seen.slice(0, 80)}`);
  }
  await page.fill("#place", "xyzzy"); ok((await page.$$("#placeList .o")).length === 0, "nonsense suggests nothing"); await page.press("#place", "Enter"); ok(await page.isVisible("#placeError"), "nonsense gets a message"); await page.press("#place", "Escape");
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

  // 8. Galway City against Cork and Leitrim, then every budget filter, worked out here from the data.
  await page.goto(base + "/rent/?area=galway-city&beds=2&compare=cork,leitrim&budget=1500"); await page.waitForSelector("#place:enabled");
  const now = (id, b) => D.rent[id][b][last], rows = await page.$$eval("#compareTable tr", (r) => r.map((x) => [...x.cells].map((c) => c.textContent)));
  const [g2, c2, l2] = ["galway-city", "cork", "leitrim"].map((id) => now(id, "2")), pct = (a, b) => (a >= b ? "+" : "−") + Math.abs(Math.round((a / b - 1) * 100)) + "%";
  ok(rows[1].slice(1).join() === [g2, c2, l2].map(e).join(), `compare, rents: ${rows[1]}`);
  ok(rows[2][3] === `${l2 >= g2 ? "+" : "−"}${e(Math.abs(l2 - g2))} (${pct(l2, g2)})`, `compare, difference: ${rows[2]}`);
  ok(rows[5][2] === Math.round(c2 / D.income.counties.Cork.take_home * 100) + "%", `compare, share of pay: ${rows[5]}`);
  await page.goto(base + "/rent/?area=dublin&beds=all&compare=dublin-8"); await page.waitForSelector("#place:enabled");
  const mixed = await page.$$eval("#compareTable tr", (r) => r.map((x) => [...x.cells].map((c) => c.textContent)));
  ok((await page.isVisible("#compareNote")) && mixed[2][2] === "–" && !mixed[5][2].includes("%"), `different half-years should show no difference or old share: ${mixed[2]} ${mixed[5]}`);

  const level = (p) => (p.level === "county" ? "county" : "place"), latest = (id, b) => { const s = D.rent[id][b] || [], i = s.findLastIndex((v) => v != null); return { v: s[i], i }; };
  await page.goto(base + "/rent/?area=dublin&beds=2&budget=1400"); await page.waitForSelector("#place:enabled");
  for (const [where, old] of [["", false], ["", true], ["*", false], ["Cork", false], ["Mayo", true]]) {
    await page.selectOption("#fcounty", where); await page.setChecked("#fold", old);
    while (await page.isVisible("#finderMore")) await page.click("#finderMore button");
    const want = D.places.filter((p) => (where === "*" ? level(p) === "county" : level(p) === "place" && (!where || p.county === where))).map((p) => latest(p.id, "2")).filter((x) => x.i >= (old ? last - 4 : last) && x.v <= 1400).map((x) => x.v).sort((a, b) => b - a).map(e);
    const listed = await page.$$eval("#finderList b", (b) => b.map((x) => x.textContent));
    ok(listed.join() === want.join() && (await text("finderCount")).startsWith(want.length ? want.length + " " : "No "), `budget list ${where || "all"} ${old}: ${listed.length} shown, ${want.length} expected`);
  }
  await page.fill("#budget", "100"); ok((await text("finderCount")).includes("The lowest average is €"), "a budget nothing fits should name the lowest average");

  await page.focus("#readAt"); await page.keyboard.press("Home");
  ok((await text("readOut")).startsWith("January–June 2008: Co. Dublin €"), `arrow keys on the chart slider: ${await text("readOut")}`);
  await page.goto(base + "/rent/?area=dun-laoghaire-dublin&beds=all&compare=leitrim"); await page.waitForSelector("#place:enabled");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#csvBtn")]), csv = require("fs").readFileSync(await file.path(), "utf8");
  const L = csv.trim().split("\r\n"), n = ["dun-laoghaire-dublin", "leitrim"].map((id) => D.rent[id].all.filter((v) => v != null).length).reduce((a, b) => a + b);
  ok(csv.startsWith("\ufeffPlace,") && L.length === n + 1 && L[L.length - 1].startsWith(`Leitrim,Leitrim,all,${P[last]},${now("leitrim", "all")},`), `CSV: ${L.length} lines, last "${L[L.length - 1]}"`);
  console.log("8. Comparison, budget list, chart slider and CSV checked.");

  // 9. Place pages.
  await Promise.all([320, 390, 768, 1440].map(async (width) => {
    const p = await browser.newPage({ viewport: { width, height: 900 } });
    for (const id of ["galway", "newtownmountkennedy-wicklow", "temple-bar-dublin-2", "dublin-8", "dublin"]) {
      await p.goto(`${base}/rent/${id}/`);
      const over = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll(".rr *")].filter((x) => x.offsetParent && !x.closest(".rr-scroll") && x.getBoundingClientRect().right > innerWidth + 1).map((x) => x.className || x.tagName)].slice(0, 4));
      ok(over[0] <= 0 && over.length === 1, `/rent/${id}/ at ${width}px sticks out: ${over}`);
      ok((await p.locator("h1").count()) === 1 && (await p.locator(".rr-bar a").count()) === 3, `/rent/${id}/ lost its heading or bar`);
    }
    await p.close();
  }));
  console.log("9. Place pages checked.");

  // 10. On a phone with the keyboard open, suggestions are visible; links to a section don't hide its heading; names for screen readers.
  const c10 = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), p10 = await c10.newPage();
  await p10.goto(base + "/rent/"); await p10.waitForSelector("#place:enabled"); await p10.tap("#place"); await p10.setViewportSize({ width: 390, height: 345 }); await p10.keyboard.type("gal");
  const seenOpts = await p10.$$eval("#placeList .o", (o) => o.filter((x) => x.getBoundingClientRect().bottom <= innerHeight).length);
  ok(seenOpts >= 2, `only ${seenOpts} suggestions are visible above a phone keyboard`);
  await c10.close();
  for (const [width, link] of [[1440, "/rent/#counties-title"], [1440, "/rent/galway/#areas-title"], [390, "/rent/#methodology"]]) {
    const p = await browser.newPage({ viewport: { width, height: 800 } }); await p.goto(base + link); await p.waitForTimeout(1500);
    const gap = await p.evaluate(() => { const h = document.querySelector(location.hash); if (!h) return 0; const b = document.querySelector(".rr-bar"), top = (getComputedStyle(b).position === "sticky" ? b : document.querySelector(".site-header")).getBoundingClientRect().bottom; return h.getBoundingClientRect().top - top; });
    ok(gap >= 0 && gap < 60, `${link} at ${width}px lands ${Math.round(gap)}px from the bar`);
    await p.close();
  }
  await page.goto(base + "/rent/"); await page.waitForSelector("#place:enabled");
  const cdp = await page.context().newCDPSession(page), { nodes } = await cdp.send("Accessibility.getFullAXTree"), named = (role) => nodes.filter((x) => !x.ignored && x.role.value === role).map((x) => x.name.value);
  ok(named("slider").includes("Most I want to spend on rent: 30% of pay"), `slider names: ${named("slider")}`);
  for (const role of ["table", "slider", "combobox", "textbox", "checkbox", "radio", "button"]) ok(named(role).every(Boolean), `a ${role} has no name for screen readers`);
  console.log("10. Phone keyboard, section links and screen-reader names checked.");

  if (other) {
    const there = await read(browser, other);
    let n = 0;
    for (const q of LINKS) for (const k of ["rent", "where", "changes", "url"]) if (there[q][k] !== seen[q][k]) { n++; console.log(`DIFFERS ${q} ${k}: "${there[q][k].slice(0, 90)}" there, "${seen[q][k].slice(0, 90)}" here`); }
    console.log(`Compared with ${other}: ${n ? n + " figures differ (expected only after new data)" : "every figure, period, change and address is the same"}.`);
  }
  await browser.close();
  console.log(failures ? `${failures} FAILED` : "All passed.");
  process.exit(failures ? 1 : 0);
})();
