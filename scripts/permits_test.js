// Browser test of the employment permits page (/employment-permits/), run by hand before publishing a change to it:
//   1. the finding, the years, the sectors and the months on the page match _data/permits.json, and nothing needs JavaScript but the search
//   2. the search finds 40 employers spread over the whole file by part of their name, whatever the capitals, accents and "&",
//      shows the right figures, shows similar names, and never sends what is typed anywhere
//   3. the year picker compares the same months only, and its table and chart follow
//   4. it all works by keyboard, every control has a name, and a failed download says so and can be tried again
//   5. the four key figures and the year columns match the data, and the section bar follows the page
//   6. nothing sticks out sideways from 320 to 1440 px (375 and 390 included) in both themes, and phones show every count
//   7. the old address /permits-2025/ forwards here
// Usage: python3 scripts/permits_data.py --employers, build the site, serve it, then
//   node scripts/permits_test.js http://localhost:4000      or, for the live site,   node scripts/permits_test.js https://malavnaik.com
// Failures never print an employer's name from the file: some are private people.
const { chromium } = require("playwright"), P = require("../_data/permits.json");
const BASE = (process.argv[2] || "http://localhost:4000").replace(/\/$/, ""), URL_ = BASE + "/employment-permits/";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";
let failures = 0, passed = 0;
const ok = (good, m) => { if (good) passed++; else { failures++; console.log("FAIL: " + m); } };
const num = (n) => n.toLocaleString("en-IE"), sum = (a) => a.reduce((x, y) => x + y, 0);
const now = P.years[P.years.length - 1], n = now.months.length;

(async () => {
  const browser = await chromium.launch();
  const open = async (o = {}) => { const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", userAgent: UA, ...o }); const p = await c.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); return p; };
  const go = (p) => p.goto(URL_ + "?t=" + Date.now(), { waitUntil: "domcontentloaded" });
  const text = (p, s) => p.$eval(s, (e) => e.textContent.replace(/\s+/g, " ").trim());

  const figures = async () => {
    const p = await open({ javaScriptEnabled: false }); await go(p); await p.waitForLoadState("load");  // on a real connection the stylesheet arrives after the HTML
    const find = await text(p, ".pm-find");
    ok(find.startsWith(num(sum(now.months)) + " permits") && P.same_months.against.slice(0, 2).every((a) => find.includes(String(a.year)) && (a.change_pct ? find.includes(Math.abs(a.change_pct) + "%") : find.includes("the same as"))), "the finding matches the data: " + find);
    const [y1, s1, last] = [P.years[P.years.length - 2], P.sectors[0], now.months[n - 1]], kpi = await p.$$eval(".pm-kpis li", (l) => l.map((x) => x.textContent.replace(/\s+/g, " ").trim()));
    ok(kpi.length === 4 && kpi[0].startsWith(num(sum(now.months)) + " ") && kpi[0].includes(Math.abs(P.same_months.against[0].change_pct) + "%") && kpi[1].startsWith(num(last) + " ") && kpi[1].includes(Math.abs(Math.round((last / y1.months[n - 1] - 1) * 1000) / 10) + "%") && kpi[2].startsWith(num(now.employers) + " ") && kpi[2].includes(num(y1.employers))
      && kpi[3].startsWith(Math.round(s1.now / sum(now.months) * 1000) / 10 + "%") && kpi[3].includes(s1.name.toLowerCase()) && kpi[3].includes(Math.round(s1.before / P.same_months.against[0].issued * 1000) / 10 + "%"), "the four key figures match the data: " + kpi.join(" | "));
    const cols = await p.$$eval(".pm-yearbars > div", (d) => d.map((x) => [x.querySelector("span").textContent, x.querySelector("b").textContent, x.querySelector("i").getBoundingClientRect().height]));
    ok(cols.length === P.years.length && P.years.every((y, i) => cols[i][0] === String(y.year) && cols[i][1] === num(y.issued) && Math.abs(cols[i][2] / cols[0][2] - y.issued / P.years[0].issued) < 0.1), "the year columns match the data, and their heights are in proportion");
    for (const t of ["counties", "nationalities"]) ok((await p.$$eval(`#pm-${t} tbody tr`, (r) => r.map((x) => x.cells[0].textContent + x.cells[2].textContent))).join("|") === P[t].filter((x) => x.issued[x.issued.length - 1]).map((x) => x.name + num(x.issued[x.issued.length - 1])).join("|"), `every row of ${t} is right`);
    const years = await p.$$eval(".pm-years tbody tr", (t) => t.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    ok(years.length === P.years.length && P.years.every((y, i) => { const r = years[years.length - 1 - i]; return r[0].startsWith(String(y.year)) && r[2] === num(y.issued) && r[4] === num(y.refused) && (y.renewal ? r[3] === num(y.renewal) : r[3].startsWith("–")); }), "every year is right");
    const sect = await p.$$eval("#pm-sectors tbody tr", (t) => t.map((r) => [...r.cells].map((c) => c.textContent.trim())));
    ok(P.sectors.every((s, i) => sect[i][0] === s.name && sect[i][2] === num(s.now) && sect[i][3] === num(s.before) && sect[i][4] === s.change) && sum(P.sectors.map((s) => s.now)) === sum(now.months), "every sector is right");
    ok(await p.$$eval("#pm-nationalities tbody tr", (r) => r.length) === P.nationalities.filter((x) => x.issued[x.issued.length - 1]).length, "without JavaScript every nationality is listed");
    ok(await p.isHidden("#pm-pick") && await p.isHidden("#pm-top") && (await p.$$("polyline")).length === 3, "without JavaScript: no dead controls, and the chart is drawn");
    await p.context().close();
  };

  const search = async () => {
    const p = await open(), sent = []; await go(p); await p.waitForTimeout(300);
    const E = JSON.parse(await p.evaluate(() => fetch("/data/permits/employers.json").then((r) => r.text())));
    ok(E.to === P.to && E.years.every((y, i) => { const m = P.years.find((x) => x.year === y); return Math.abs(sum(E.rows.map((r) => r[1][i])) + E.left_out.issued[i] - sum(m.months)) <= 2; }), "employers, with those left out, add up to the page's totals");
    ok(E.left_out.names > 0 && !E.rows.some((r) => /^(mr|mrs|ms|miss)\.? /i.test(r[0]) && !/limited|ltd/i.test(r[0])), "names that may be private people are left out");
    p.on("request", (r) => sent.push(r.url()));
    const type = async (q) => { await p.fill("#pm-q", ""); await p.waitForTimeout(140); await p.fill("#pm-q", q); await p.waitForFunction(() => /match|words|Type at/.test(document.querySelector("#pm-say").textContent)); };
    let missed = 0, wrong = 0;
    for (let k = 0; k < 40; k++) {
      const r = E.rows[Math.floor((k + 0.5) * E.rows.length / 40)]; await type(r[0].toUpperCase());
      const row = await p.$$eval("#pm-results > li", (l, name) => { const i = l.find((x) => x.querySelector(".nm").textContent === name); if (i) { i.querySelector("details").open = true; i.querySelector("details").dispatchEvent(new Event("toggle")); } return i && [i.querySelector("summary b").textContent, [...i.querySelectorAll("tbody tr")].map((t) => t.cells[2].textContent)]; }, r[0]);
      if (!row) missed++; else if (row[0] !== num(r[1][r[1].length - 1]) || row[1].join() !== r[1].map(num).reverse().join()) wrong++;
    }
    ok(!missed && !wrong, `40 employers across the file: ${missed} not found, ${wrong} with other figures`);
    await type("cork university"); ok((await text(p, "#pm-results > li .nm")) === "Cork University Hospital", "part of a name finds the employer");
    await type("ernst and young"); ok((await p.$$eval("#pm-results .nm", (e) => e.map((x) => x.textContent))).includes("Ernst & Young"), '"and" finds "&"');
    await type("redwood extended"); await p.click("#pm-results summary"); await p.waitForSelector("#pm-results details[open] table");
    ok(/similar names/.test(await text(p, "#pm-results > li")) && await p.$eval("#pm-results > li details", (d) => d.querySelector("ul").compareDocumentPosition(d.querySelector("table")) & 4), "similar names are shown, before the figures");
    await type("zzqqxx"); ok(/^No name matches/.test(await text(p, "#pm-say")) && !(await p.$("#pm-results > li")), "nothing found is explained");
    await type("cork zzqqxx"); ok(/^No name has all those words/.test(await text(p, "#pm-say")) && await p.$("#pm-results > li"), "one word of two still helps");
    const names = () => p.$$eval("#pm-results .nm", (e) => e.map((x) => x.textContent));
    await type("university hopsital kerry"); ok((await names()).includes("University Hospital Kerry") && /^No exact match/.test(await text(p, "#pm-say")), "two letters swapped still finds it");
    await type("universityhospital"); ok((await names()).length > 1, "words typed without the space still match");
    await type("cork university"); ok((await p.$$eval("#pm-results > li:first-child mark", (m) => m.map((x) => x.textContent.toLowerCase()))).join(" ").includes("cork"), "the typed words are marked in the name");
    const at = () => p.evaluate(() => [...document.querySelectorAll("#pm-results summary")].indexOf(document.activeElement));
    await p.focus("#pm-q"); await p.keyboard.press("ArrowDown"); ok((await at()) === 0, "arrow down goes from the box to the first result"); await p.keyboard.press("Enter");
    ok(await p.$eval("#pm-results details", (d) => d.open), "Enter opens it"); await p.keyboard.press("ArrowUp"); ok(await p.evaluate(() => document.activeElement.id === "pm-q"), "arrow up goes back to the box");
    await type("limited"); ok((await p.$$("#pm-results > li")).length === 25, "25 at a time");
    await p.focus("#pm-next"); await p.keyboard.press("Enter");
    ok((await p.$$("#pm-results > li")).length === 50 && await p.evaluate(() => document.activeElement === document.querySelectorAll("#pm-results summary")[25]), "show more by keyboard goes to the first new row");
    await p.click("#pm-top"); await p.waitForFunction(() => /^The 25/.test(document.querySelector("#pm-say").textContent));
    const best = E.rows.map((r) => r[1][r[1].length - 1]).sort((a, b) => b - a).slice(0, 25);
    ok((await p.$$eval("#pm-results summary b", (b) => b.map((x) => x.textContent))).join("|") === best.map(num).join("|"), "the 25 with the most permits");
    ok(!sent.some((u) => /redwood|cork|zzqq|ernst/i.test(u)) && !/[?#].*(redwood|cork)/.test(p.url()), "what is typed never leaves the browser");
    ok(!p.errors.length, "no script errors: " + p.errors); await p.context().close();
  };

  const picker = async () => {
    const p = await open(); await go(p); await p.waitForSelector("#pm-pick:not([hidden])");
    const by = Object.fromEntries(P.years.map((y) => [y.year, y.months]));
    for (const [a, b, c] of [[now.year, 2019, 2011], [2012, 2013, ""], [2024, now.year, 2022], [2016, 2016, ""]]) {
      await p.selectOption("[name=a]", String(a)); await p.selectOption("[name=b]", String(b)); await p.selectOption("[name=c]", String(c));
      const ys = [...new Set([a, b, c].filter(Boolean))], m = Math.min(...ys.map((y) => by[y].length)), got = await p.$$eval("#pm-same li b", (e) => e.map((x) => x.textContent));
      ok(got.join("|") === ys.map((y) => num(sum(by[y].slice(0, m)))).join("|"), `${ys}: totals over the same ${m} months`);
      ok((await p.$$("#pm-plot polyline")).length === ys.length && (await p.$$eval("#pm-months tr:first-child td", (e) => e.map((x) => x.textContent))).join("|") === ys.map((y) => num(by[y][0])).join("|"), `${ys}: chart and table follow`);
      ok(await p.$eval("#pm-plot svg", (s) => [...s.querySelectorAll("polyline")].every((l) => l.getAttribute("points").split(" ").every((q) => { const v = +q.split(",")[1]; return v >= 0 && v <= 100; }))), `${ys}: the lines stay inside the chart`);
      ok(await p.isVisible(".pm-mark") === ys.includes(2025), `${ys}: the April 2025 note shows only with 2025`);
    }
    await p.hover("#pm-plot", { position: { x: 5, y: 50 } }); ok((await text(p, "#pm-read")).startsWith("January"), "pointing at the chart reads the month");
    for (const id of await p.$$eval(".pm-nav a", (a) => a.map((x) => x.hash.slice(1)))) { await p.click(`.pm-nav a[href="#${id}"]`); await p.waitForTimeout(80); ok(await p.evaluate((i) => document.querySelector(".pm-nav [aria-current]").hash === "#" + i && document.getElementById(i).getBoundingClientRect().top < innerHeight / 2, id), "the section bar goes to and marks " + id); }
    await p.focus("#pm-counties + button"); await p.keyboard.press("Enter");
    ok((await p.locator("#pm-counties tbody tr:visible").count()) >= 26 && await p.getAttribute("#pm-counties + button", "aria-expanded") === "true", "all counties open by keyboard");
    ok((await p.$$eval("main input, main select, main button, main summary, main a", (e) => e.filter((x) => x.offsetParent && !(x.labels && x.labels.length ? x.labels[0].textContent : x.textContent).trim()).length)) === 0, "every control has a name");
    await p.context().close();
  };

  const broken = async () => {
    const p = await open(); let off = true; await p.route(/employers\.json/, (r) => (off ? r.abort() : r.continue())); await go(p); await p.waitForTimeout(200);
    await p.fill("#pm-q", "cork"); await p.waitForFunction(() => /couldn't be loaded/.test(document.querySelector("#pm-say").textContent)); off = false;
    await p.fill("#pm-q", "cork university"); await p.waitForSelector("#pm-results > li"); ok(true, ""); await p.context().close();
    const o = await open(); await o.goto(BASE + "/permits-2025/", { waitUntil: "domcontentloaded" }); await o.waitForURL(/\/employment-permits\//, { timeout: 15000 }).catch(() => {}); ok(/\/employment-permits\//.test(o.url()), "the old address forwards"); await o.context().close();
  };

  const size = (w, t) => async () => {
    const p = await open({ viewport: { width: w, height: 844 }, colorScheme: t }); await go(p); await p.waitForTimeout(250);
    await p.fill("#pm-q", "unlimited company"); await p.waitForSelector("#pm-results > li"); await p.click("#pm-results summary"); for (const s of await p.$$("main details:not([open]) > summary")) if (!(await s.evaluate((e) => e.closest("#pm-results")))) await s.click();
    const r = await p.evaluate(() => {
      const L = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const i = getComputedStyle(document.querySelector("#pm-q")), a = L(i.borderTopColor), b = L(getComputedStyle(document.querySelector(".pm-search")).backgroundColor);
      const out = [...document.querySelectorAll("main *")].filter((e) => e.offsetParent && !e.closest("svg, .sr-only, .pm-nav ul") && e.getBoundingClientRect().right > innerWidth + 1).length;
      return { over: document.documentElement.scrollWidth - innerWidth, out, border: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), small: [...document.querySelectorAll("main input, main select, main button, main summary, .pm-nav a, .pm-files a")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 36).length,
        counts: [...document.querySelectorAll(".pm-t tbody tr:not([hidden]) td.r")].filter((e) => e.offsetParent === null).length, searchY: document.querySelector("#pm-q").getBoundingClientRect().top + scrollY };
    });
    ok(r.over <= 0 && !r.out && r.border >= 3 && !r.small && !r.counts && (w > 430 || w < 375 || r.searchY < 844) && !p.errors.length, `${w}px ${t}: ${JSON.stringify(r)} ${p.errors}`); await p.context().close();
  };
  const jobs = [figures, search, picker, broken, ...[320, 360, 375, 390, 430, 768, 1024, 1440].flatMap((w) => ["light", "dark"].map((t) => size(w, t)))];
  await Promise.all([1, 2, 3, 4].map(async () => { for (let j; (j = jobs.shift());) await j().catch((e) => ok(false, e.message.split("\n")[0])); }));
  await browser.close();
  console.log(failures ? `${failures} FAILED, ${passed} passed.` : `All ${passed} employment permits checks passed.`); process.exit(failures ? 1 : 0);
})();
