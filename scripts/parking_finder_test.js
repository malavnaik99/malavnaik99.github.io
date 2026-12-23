// Free parking finder test in a real browser (run by hand after changes; needs Playwright + Chromium).
//   node scripts/parking_finder_test.js http://localhost:4000      (a local build)   or   https://malavnaik.com
// Checks what the finder promises: "Free" only with public access recorded, the "check who may park" group always apart,
// gaps in the accessible bay data said out loud, no claim about empty spaces, and no errors or sideways scroll.
const { chromium } = require("playwright");
const BASE = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; if (!ok || process.env.VERBOSE) console.log((ok ? "PASS " : "FAIL ") + what); };

async function open(browser, options, theme) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 } }, options));
  if (theme) await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  await ctx.route(/tile\.openstreetmap|zgo\.at|cloudflareinsights|websitelaunches/, (r) => r.abort());
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.goto(BASE + "/free-parking/", { waitUntil: "load" });
  await page.waitForSelector("#pk-place:not([disabled])");
  page.find = async (q) => { await page.fill("#pk-place", q); await page.click(".pk-field button"); };
  page.results = () => page.$$eval(".pk-item", (l) => l.map((x) => ({ text: x.innerText.replace(/\s+/g, " "), n: +x.querySelector(".pk-num").textContent,
    label: x.querySelector(".pk-chip").textContent, group: (() => { let g = x.parentElement.previousElementSibling; while (g && g.tagName !== "H2") g = g.previousElementSibling; return g ? g.textContent : ""; })() })));
  return page;
}

(async () => {
  const browser = await chromium.launch();
  const osm = await (await browser.newPage()).goto(BASE + "/data/parking/osm.json").then((r) => r.json());
  const free = osm.spots.filter((s) => s.c === "free" || s.c === "free-limited");
  check(free.length > 500 && !free.some((s) => s.u), "no car park is Free with who may park unknown");
  check(free.every((s) => !/hotel|staff|tesco|lidl|aldi|supervalu|school/i.test(s.n || "") || s.q), "a hotel, shop, school or staff name always carries the warning");
  check(free.every((s) => !/^(no|unlimited)$/i.test(s.m || "")), "\"no\" and \"unlimited\" are never a time limit");
  check(!osm.spots.some((s) => /[a-z] ?@|\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/.test(((s.f || "") + (s.h || "")).replace(/\u201c.*?\u201d/g, ""))), "no raw charge or hours codes outside quotes");

  await Promise.all([
    (async () => { // groups, labels and words, in several towns
      const p = await open(browser);
      for (const town of ["Letterkenny", "Bray", "Dublin", "Galway", "Wexford"]) {
        await p.find(town);
        const r = await p.results(), firstCheck = r.findIndex((x) => /check who may park/.test(x.label));
        check(r.length > 0 && r.length <= 25 && r.every((x, i) => x.n === i + 1), `${town}: numbered 1 to ${r.length}`);
        check(r.every((x) => /check who may park/.test(x.label) === /check who may park/.test(x.group)), `${town}: "check" car parks only in their own group`);
        check(firstCheck < 0 || r.slice(firstCheck).every((x) => /check who may park/.test(x.label)), `${town}: the "check" group comes last`);
        check(r.every((x) => /Hours( not recorded|:)/.test(x.text) && /last checked|no check date recorded/.test(x.text)), `${town}: unknown hours and check dates are said`);
        check(!/\b(available|vacant|spaces free)\b/i.test(r.map((x) => x.text).join(" ")), `${town}: no claim about empty spaces`);
      }
      await p.check("input[value=set]", { force: true });
      check((await p.results()).every((x) => /^(Free|No charge)/.test(x.label)), "Sunset lists only car parks with no charge");
      check(!p.errors.length, "no script errors: " + p.errors);
    })(),
    (async () => { // accessible bays: a gap in the data never reads as "none"
      const p = await open(browser);
      await p.click(".pk-more summary");
      check(await p.isHidden("[data-cover]"), "no coverage note until accessible bays are chosen");
      await p.check("#pk-c-accessible");
      for (const [town, covered] of [["Dublin", true], ["Cork", false], ["Letterkenny", false], ["Limerick", false]]) {
        await p.find(town);
        const t = await p.textContent("[data-cover]");
        check(/no accessible bay data near/.test(t) === !covered && /Fingal, Galway City/.test(t), `${town}: coverage note is right (${t.slice(0, 60)})`);
      }
    })(),
    (async () => { // the map: what is shared is said first, on a phone too
      const p = await open(browser);
      check(/address and the area shown/.test(await p.innerText(".pk-map-ask")), "the map button says what OpenStreetMap will see");
      await p.find("Bray"); await p.click("[data-map]");
      await p.waitForSelector(".leaflet-interactive");
      check(await p.locator(".leaflet-interactive").count() === (await p.results()).length + 1, "one marker for each result, and one for the place");
      check(!p.errors.length, "map: no script errors: " + p.errors);
    })(),
    (async () => { // location allowed, and refused
      const yes = await open(browser, { geolocation: { latitude: 53.2744, longitude: -9.0491 }, permissions: ["geolocation"] });
      await yes.click("[data-near]"); await yes.waitForSelector(".pk-item");
      check(/near you|nearest to you/.test(await yes.textContent("[data-status]")), "Near me lists results");
      const no = await open(browser);
      await no.click("[data-near]"); await no.waitForFunction(() => /Couldn't/.test(document.querySelector("[data-status]").textContent));
      await no.find("Howth"); check((await no.results()).length > 0, "a refused location leaves search working");
    })(),
    ...["light", "dark"].map(async (theme) => {
      for (const width of [320, 360, 390, 768, 1440]) {
        const p = await open(browser, { viewport: { width, height: 900 } }, theme);
        await p.click(".pk-more summary"); await p.check("#pk-c-accessible"); await p.find("Letterkenny");
        check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${theme}: no sideways scroll`);
        check(!p.errors.length, `${width}px ${theme}: no script errors`);
        await p.context().close();
      }
    }),
  ]);
  await browser.close();
  console.log(failed ? `${failed} check(s) failed` : "Free parking finder: all checks passed");
  process.exit(failed ? 1 : 0);
})();
