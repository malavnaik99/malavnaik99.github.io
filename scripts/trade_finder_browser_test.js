// Browser test of the India–EU guide (/india-eu-trade/) and its case study, run by hand before publishing a change to them.
// The ranking itself is tested in every deploy (node scripts/trade_finder_test.js); this checks the real page in a browser:
//   1. every picker choice (each visitor type × 12 sector choices × the needs that visitor is offered) shows exactly the cards the ranking picks,
//      from a shared link (?role=&sector=&need=), with no page errors
//   2. tapping the chips changes the address, the Back button restores the previous results, role pages keep
//      their duty cards, the sector cards' "Find leads" links keep the choices, and the keyboard works
//   3. with JavaScript off, every source is still listed and both duty directions show
//   4. no page is wider than a 360-pixel phone screen
// Needs Playwright (preinstalled in Claude Code cloud sessions; elsewhere: npm i playwright && npx playwright install chromium).
// Usage: build the site, serve it (python3 -m http.server 4000 -d _site), then
//   node scripts/trade_finder_browser_test.js http://localhost:4000
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const src = fs.readFileSync(path.join(__dirname, "..", "assets", "india-eu-trade.js"), "utf8");
eval(src.split("if (typeof document")[0]); // trRank and trPick, the same ranking the page runs
const S = require("../_data/india_eu_trade/sources.json");
const SEC = require("../_data/india_eu_trade/sectors.json");
const base = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
const PAGES = ["/india-eu-trade/", "/india-eu-trade/find-buyers-in-europe/", "/india-eu-trade/find-suppliers-in-india/",
  "/india-eu-trade/export-to-india/", "/india-eu-trade/import-from-europe/", "/projects/india-eu-trade/"];
let failures = 0;
const fail = (m) => { failures++; console.log("FAIL: " + m); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // 1. Every picker choice, opened as a shared link.
  const sectors = [""].concat(SEC.sectors.map((s) => s.id));
  let n = 0;
  await page.goto(base + "/india-eu-trade/");
  for (const r of S.roles) for (const sec of sectors) for (const need of [""].concat(r.needs)) {
    const q = new URLSearchParams({ role: r.id }); if (sec) q.set("sector", sec); if (need) q.set("need", need);
    await page.goto(base + "/india-eu-trade/?" + q + "#finder");
    const shown = await page.$$eval("#tr-results .tr-list > .tr-src", (els) => els.map((e) => e.dataset.id));
    const want = trPick(S.sources, { role: r.id, sector: sec, need: need }).picked.map((i) => S.sources[i].id);
    if (shown.join() !== want.join()) fail(`${q}: page shows [${shown}], ranking says [${want}]`);
    const pressed = await page.$$eval(".tr-chip[aria-pressed=true]", (els) => els.map((e) => e.dataset.k + "=" + e.dataset.v));
    const bad = await page.$$eval("#tr-results .tr-list > .tr-src", (els, role) => els.filter((e) => {
      const on = [...e.querySelectorAll("[data-for]")].filter((b) => !b.hidden && b.offsetHeight > 0);
      return on.length !== 1 || !on[0].dataset.for.split(" ").includes(role) || !/^Shown because: \S/.test(e.querySelector(".tr-why").textContent);
    }).map((e) => e.dataset.id), r.id);
    if (bad.length) fail(`${q}: ${bad} should show one set of steps, for this visitor, and why it's there`);
    const offered = await page.$$eval('.tr-chip[data-k=need]:not([hidden])', (els) => els.filter((e) => e.offsetHeight > 0).map((e) => e.dataset.v).join());
    if (offered !== ["", ...S.needs.map((x) => x.id).filter((x) => r.needs.includes(x))].join()) fail(`${q}: offers the needs ${offered}`);
    if (pressed.join() !== [`role=${r.id}`, `sector=${sec}`, `need=${need}`].join()) fail(`${q}: chips pressed ${pressed}`);
    n++;
  }
  console.log(`1. ${n} picker choices checked in the browser.`);

  // An older shared link asking for something this visitor isn't offered any more falls back to "Anything".
  await page.goto(base + "/india-eu-trade/?role=eu-buyer&sector=textiles&need=buyer#finder");
  if ((await page.getAttribute('.tr-chip[data-k=need][data-v=""]', "aria-pressed")) !== "true") fail("an old link with a need this visitor isn't offered should fall back to Anything");

  // 2. Chips change the address; Back restores the previous results.
  await page.goto(base + "/india-eu-trade/#finder");
  await page.click('.tr-chip[data-k=role][data-v=eu-buyer]');
  await page.click('.tr-chip[data-k=sector][data-v=textiles]');
  const first = await page.$$eval("#tr-results .tr-src", (els) => els.map((e) => e.dataset.id).join());
  if (!page.url().includes("role=eu-buyer") || !page.url().includes("sector=textiles")) fail("chips did not update the address: " + page.url());
  await page.click('.tr-chip[data-k=need][data-v=fair]');
  await page.goBack();
  const back = await page.$$eval("#tr-results .tr-src", (els) => els.map((e) => e.dataset.id).join());
  if (back !== first) fail("Back did not restore the previous results");
  // Changing who you are drops a need the new visitor isn't offered.
  await page.goto(base + "/india-eu-trade/?role=in-exporter&need=agent#finder");
  await page.click('.tr-chip[data-k=role][data-v=in-importer]');
  if (page.url().includes("need=") || (await page.isVisible('.tr-chip[data-k=need][data-v=agent]'))) fail("an importer is still offered sales agents: " + page.url());
  // On a role page (one duty direction only), picking another visitor type must not hide its duty cards.
  await page.goto(base + "/india-eu-trade/find-buyers-in-europe/#finder");
  await page.click('.tr-chip[data-k=role][data-v=eu-exporter]');
  const visible = await page.$$eval("[data-panel]", (els) => els.filter((e) => !e.hidden).length);
  if (visible !== 1) fail(`role page: ${visible} duty panels visible after picking another visitor type`);
  // …and its results for that other visitor type are still exactly the ranking's (its cards come from two places there).
  for (const r of S.roles) for (const sec of ["", "textiles", "machinery"]) {
    const q = new URLSearchParams({ role: r.id }); if (sec) q.set("sector", sec);
    for (const rp of ["find-buyers-in-europe", "import-from-europe"]) {
      await page.goto(`${base}/india-eu-trade/${rp}/?${q}#finder`);
      const shown = await page.$$eval("#tr-results .tr-list > .tr-src", (els) => els.map((e) => e.dataset.id));
      const want = trPick(S.sources, { role: r.id, sector: sec, need: "" }).picked.map((i) => S.sources[i].id);
      if (shown.join() !== want.join()) fail(`${rp}?${q}: page shows [${shown}], ranking says [${want}]`);
    }
  }
  // "Find partners for …" on a sector card keeps the visitor type and sets the sector.
  await page.goto(base + "/india-eu-trade/?role=in-exporter#sectors");
  await page.click('[data-panel="in-eu"] .tr-duty[data-sector="textiles"] summary');
  await page.click('[data-tr-lead="textiles"]');
  if (!page.url().includes("role=in-exporter") || !page.url().includes("sector=textiles")) fail("sector card link lost the choices: " + page.url());
  // Keyboard only: Tab to a chip and press Enter.
  await page.goto(base + "/india-eu-trade/#finder");
  await page.focus('.tr-chip[data-k=role][data-v=eu-buyer]');
  await page.keyboard.press("Enter");
  if ((await page.getAttribute('.tr-chip[data-k=role][data-v=eu-buyer]', "aria-pressed")) !== "true") fail("a chip can't be chosen with the keyboard");
  console.log("2. Address, Back button, role pages, sector links and keyboard checked.");

  // Yearly steps: each path on the page shows the data's own figures, in both layouts (columns when wide, rows on a phone).
  const cards = SEC.cards.filter((c) => c.sector !== "all"), paths = cards.flatMap((c) => c.rates.filter((r) => r.path).map((r) => ({ at: `[data-panel="${c.direction}"] [data-sector="${c.sector}"] .tr-path[aria-label^="${r.label}"]`, r })));
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/india-eu-trade/");
    for (const { at, r } of paths) {
      const got = await page.$eval(at, (e) => [...e.querySelectorAll("b")].map((b) => parseFloat(b.textContent)));
      const want = [r.today_pct, ...r.path.filter((v, i) => v !== r.path[i + 1])];
      if (got.join() !== want.join()) fail(`${r.label}: the page's yearly steps are ${got}, the data says ${want}`);
    }
    await page.$$eval("details.tr-duty, .tr-duty details", (els) => els.forEach((e) => { e.open = true; }));
    const clash = await page.$$eval(".tr-path-box", (els) => els.filter((e) => e.offsetHeight && [...e.querySelectorAll("b, span")].some((b) => { const x = b.getBoundingClientRect(), y = e.getBoundingClientRect(); return x.top < y.top - 1 || x.right > y.right + 1 || b.scrollWidth > b.clientWidth + 1; })).length);
    if (clash) fail(`${clash} yearly charts have labels outside their box at ${width}px`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  console.log(`   ${paths.length} products' yearly steps match the data at 1280 and 360px.`);

  // 3. JavaScript off: all sources listed (main page), both directions of duties shown.
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const p2 = await nojs.newPage();
  await p2.goto(base + "/india-eu-trade/");
  const listed = await p2.$$eval(".tr-role-list .tr-src", (els) => new Set(els.map((e) => e.dataset.id)).size);
  if (listed !== S.sources.length) fail(`without JavaScript ${listed} of ${S.sources.length} sources are listed`);
  await p2.click('[data-panel="eu-in"] .tr-duty[data-sector="food"] summary'); // sector rows open without JavaScript
  if (!(await p2.isVisible('[data-panel="eu-in"] .tr-duty[data-sector="food"] .tr-path'))) fail("without JavaScript a sector row doesn't open to its yearly steps");
  const panels = await p2.$$eval("[data-panel]", (els) => els.filter((e) => !e.hidden && e.offsetHeight > 0).length);
  if (panels !== 2) fail(`without JavaScript ${panels} of 2 duty directions show`);
  await nojs.close();
  console.log("3. JavaScript-off view checked.");

  // 4. Phone width, and no page errors anywhere.
  const phone = await browser.newPage({ viewport: { width: 360, height: 780 } });
  phone.on("pageerror", (e) => errors.push(e.message));
  for (const u of PAGES) {
    const res = await phone.goto(base + u);
    if (!res || res.status() !== 200) { fail(`${u} answered ${res && res.status()}`); continue; }
    const wide = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) fail(`${u} is ${wide}px wider than a 360px phone`);
  }
  console.log(`4. ${PAGES.length} pages checked at 360px.`);
  if (errors.length) fail("page errors: " + [...new Set(errors)].join(" | "));
  await browser.close();
  console.log(failures ? `${failures} problem(s) found.` : "All browser checks passed.");
  process.exit(failures ? 1 : 0);
})();
