// Browser test of the five tools together (/rent/, /cost-rental/, /free-parking/, /employment-permits/, /india-eu-trade/), run by hand
// before publishing. Each tool also has its own deeper test; Cost Rental's is here (parts 2 and 3).
//   1. every tool at seven widths in both themes: loads, no script errors, nothing sticks out sideways, one h1, links to the other four
//   2. Cost Rental: every place that counts open schemes agrees, now and at the second before, at and after each closing time;
//      with nothing open the main button is the eligibility checker; the site search never states a status that can go out of date
//   3. Cost Rental: filters, their address, Back, "clear", and the eligibility checker with the keyboard and saved answers
//   4. Free Parking: a place to start from in one tap, and no request to the map servers before the visitor agrees
//   5. if a data file fails, each tool says so in words and offers a way on
// Usage: build the site, serve it (python3 -m http.server 4000 -d _site), then
//   node scripts/products_test.js http://localhost:4000 [2026-12-08T12:30:00Z]      the time to start from, for a build made with an older date
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "http://localhost:4000").replace(/\/$/, ""), START = process.argv[3] ? Date.parse(process.argv[3]) : Date.now();
const TOOLS = ["rent", "cost-rental", "free-parking", "employment-permits", "india-eu-trade"];
let failed = 0;
const ok = (good, what) => { if (!good) { failed++; console.log("FAIL: " + what); } };

async function open(browser, path, { width = 390, height = 844, theme, at, block } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, reducedMotion: "reduce" });
  if (theme) await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  if (at) await ctx.clock.setFixedTime(at);
  const page = await ctx.newPage(); page.errors = []; page.outside = [];
  await ctx.route((u) => !u.href.startsWith(BASE) && u.protocol.startsWith("http"), (r) => { page.outside.push(r.request().url()); r.abort(); });
  if (block) await ctx.route(block, (r) => r.abort());
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: "load" });
  return page;
}
const done = (page) => page.context().close();

async function everyTool(browser) {
  const jobs = TOOLS.flatMap((t) => [360, 390, 430, 768, 1024, 1440, 1920].flatMap((w) => ["light", "dark"].map((theme) => [t, w, theme])));
  await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) {
    const [t, width, theme] = j, p = await open(browser, `/${t}/`, { width, theme }), name = `/${t}/ ${width}px ${theme}`;
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll("h1").length,
      theme: document.documentElement.dataset.theme, links: [...document.querySelectorAll(".more-tools a")].map((a) => a.pathname).sort().join() }));
    ok(!p.errors.length, `${name}: script errors: ${p.errors}`); ok(r.over <= 0, `${name}: ${r.over}px too wide`); ok(r.h1 === 1, `${name}: ${r.h1} h1`); ok(r.theme === theme, `${name}: theme is ${r.theme}`);
    ok(r.links === TOOLS.filter((x) => x !== t).map((x) => `/${x}/`).sort().join(), `${name}: links to the other tools: ${r.links}`);
    await done(p);
  } }));
  console.log("1. Five tools, seven widths, both themes checked.");
}

async function counts(browser) {
  const first = await open(browser, "/ireland-guides/", { at: START });
  const closing = [...new Set((await first.getAttribute("[data-closes]", "data-closes")).trim().split(/\s+/).filter(Boolean).map(Number))].filter((t) => t > START); await done(first);
  const times = [START, ...closing.flatMap((t) => [t - 1000, t, t + 1000])];
  await Promise.all([0, 1, 2, 3].map(async (k) => { for (let i = k; i < times.length; i += 4) {
    const at = times[i], name = new Date(at).toISOString(), g = await open(browser, "/ireland-guides/", { at }), guide = +(await g.textContent("[data-closes]")); await done(g);
    const p = await open(browser, "/cost-rental/", { at });
    const s = await p.evaluate(() => { const n = (q) => document.querySelector(q).textContent.trim(); return { fact: n('[data-fact="open"]'), badge: n('[data-count="open"]'), said: n("[data-said]"), answer: n("[data-answer]"),
      cards: [...document.querySelectorAll('[data-list="open"] [data-scheme]')].length, main: n("[data-cta] .btn-accent:not([hidden])"), mains: document.querySelectorAll("[data-cta] .btn-accent:not([hidden])").length }; });
    const n = parseInt(s.answer, 10) || 0;
    ok([+s.fact, +s.badge.split(" ")[0], parseInt(s.said, 10), s.cards, n].every((x) => x === guide), `${name}: Ireland Guides says ${guide}, Cost Rental ${JSON.stringify(s)}`);
    ok(s.mains === 1 && s.main === (guide ? "Find available homes" : "Check your eligibility"), `${name}: ${guide} open, main button "${s.main}"`);
    await done(p);
  } }));
  const p = await open(browser, "/cost-rental/"), search = await p.evaluate(() => fetch("/search.json").then((r) => r.json())); await done(p);
  const rows = search.filter((x) => /^Cost Rental/.test(x.k));
  ok(rows.length > 0 && !rows.some((x) => /accepting|opening|verification|unavailable/i.test(x.k)), "the site search shows closing dates, not a status");
  console.log(`2. Open scheme counts agree at ${times.length} moments.`);
}

async function costRental(browser) {
  const p = await open(browser, "/cost-rental/?show=all", { at: START, width: 1440, height: 900 }), search = () => p.evaluate(() => location.search);
  const visible = () => p.$$eval("[data-scheme]", (l) => l.filter((x) => !x.hidden).length), all = await visible();
  const county = await p.$eval("[data-scheme]", (x) => x.dataset.county), want = await p.$$eval("[data-scheme]", (l, c) => l.filter((x) => x.dataset.county === c).length, county);
  await p.selectOption("[name=county]", county);
  ok((await visible()) === want && new URLSearchParams(await search()).get("county") === county, `filter ${county}: ${await visible()} of ${want}, ${await search()}`);
  await p.reload(); ok((await visible()) === want, "a filter link shows the same list again");
  await p.locator("[data-scheme]:not([hidden]) h3 a").first().click(); await p.goBack(); ok((await p.inputValue("[name=county]")) === county && (await visible()) === want, "Back keeps the filter");
  await p.click("[data-filters-clear]"); ok((await visible()) === all && !(await search()).includes("county"), "clear shows everything again"); ok(!p.errors.length, "filters: " + p.errors); await done(p);

  const q = await open(browser, "/cost-rental/eligibility/", { width: 1440, height: 900 }), verdict = () => q.textContent("[data-verdict]"), before = await verdict();
  await q.focus('input[name="where"]'); await q.keyboard.press("Space");
  ok(await q.isChecked('input[name="where"]') && (await verdict()) !== before, `the checker answers the keyboard: "${await verdict()}"`);
  ok(!(await q.evaluate(() => location.href)).includes("#"), "answers never reach the address");
  await q.reload(); ok(await q.isChecked('input[name="where"]'), "answers are kept on this device");
  await q.click("[data-clear]"); ok(!(await q.isChecked('input[name="where"]')), "answers can be cleared"); ok(!q.errors.length, "checker: " + q.errors); await done(q);
  console.log("3. Cost Rental filters and checker checked.");
}

async function parking(browser) {
  for (const width of [390, 1440]) {
    const p = await open(browser, "/free-parking/", { width }); await p.waitForSelector(".pk-choices button");
    const names = await p.$$eval(".pk-choices button", (l) => l.map((b) => b.textContent)); ok(names.length === 6, `places to start: ${names}`);
    await p.locator(".pk-choices button").first().click(); await p.waitForSelector(".pk-item");
    ok(await p.evaluate(() => document.activeElement.classList.contains("pk-row")), `${width}px: focus moves to the first result`);
    ok((await p.isVisible(".pk-map-ask")) === (width > 960), `${width}px: the map ${width > 960 ? "asks beside" : "waits behind"} the list`);
    ok(!p.outside.some((u) => /openstreetmap/.test(u)), `${width}px: no map request before the visitor agrees`);
    if (width > 960) { await p.click("[data-view=list]"); await p.fill("#pk-place", "Cork"); await p.press("#pk-place", "Enter"); ok(await p.isHidden(".pk-mapcol"), "List stays chosen for the next search"); }
    await done(p);
  }
  console.log("4. Free Parking start and map consent checked.");
}

async function failures(browser) {
  for (const [path, block, box, words] of [["/rent/", "**/rents.json", "#rentNote", /couldn't load/], ["/free-parking/", "**/osm.json", "[data-status]", /didn't load.*Try again/]]) {
    const p = await open(browser, path, { block }); await p.waitForFunction(([b, w]) => new RegExp(w).test(document.querySelector(b).textContent), [box, words.source], { timeout: 15000 }).catch(() => {});
    ok(words.test(await p.textContent(box)), `${path} without its data says: ${await p.textContent(box)}`); await done(p);
  }
  const p = await open(browser, "/employment-permits/", { block: "**/employers.json*" }); await p.fill("#employers input", "microsoft"); await p.waitForTimeout(800);
  ok(/could|couldn't|didn't|try again/i.test(await p.innerText("#employers")), "/employment-permits/ without its data: " + (await p.innerText("#employers")).slice(-160)); await done(p);
  console.log("5. Failed data checked.");
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all([everyTool, counts, costRental, parking, failures].map((f) => f(browser).catch((e) => ok(false, f.name + ": " + e.message.split("\n")[0]))));
  await browser.close();
  console.log(failed ? `${failed} FAILED` : "All checks passed."); process.exit(failed ? 1 : 0);
})();
