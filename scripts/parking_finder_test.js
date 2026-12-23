// Free parking finder test in a real browser (run by hand after changes; needs Playwright + Chromium).
//   node scripts/parking_finder_test.js http://localhost:4000      (a local build)   or   https://malavnaik.com
// Checks what the finder promises: "Free" only with public access recorded, the "check who may park" group always apart,
// gaps in the accessible bay data said out loud, no claim about empty spaces, and no errors or sideways scroll;
// a search always ends in a result, a choice or a suggestion; long beaches are linked to their car parks; and a car park
// with opening hours never comes first for sunrise or sunset, and always carries a warning.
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
  page.pick = async (kind) => { if (await page.isVisible(".pk-more summary") && !(await page.$eval(".pk-more", (d) => d.open))) await page.click(".pk-more summary"); await page.check("#pk-c-" + kind); };
  page.results = () => page.$$eval(".pk-item", (l) => l.map((x) => ({ text: x.innerText.replace(/\s+/g, " "), n: +x.querySelector(".pk-num").textContent,
    label: x.querySelector(".pk-chip").lastChild.textContent, y: x.getBoundingClientRect().top + scrollY, group: (() => { let g = x.parentElement.previousElementSibling; while (g && g.tagName !== "H2") g = g.previousElementSibling; return g ? g.textContent : ""; })() })));
  return page;
}

(async () => {
  const browser = await chromium.launch(); process.on("unhandledRejection", (e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
  const osm = await (await browser.newPage()).goto(BASE + "/data/parking/osm.json").then((r) => r.json());
  const free = osm.spots.filter((s) => s.c === "free" || s.c === "free-limited");
  check(free.length > 500 && !free.some((s) => s.u), "no car park is Free with who may park unknown");
  check(free.every((s) => !/hotel|staff|tesco|lidl|aldi|supervalu|school/i.test(s.n || "") || s.q), "a hotel, shop, school or staff name always carries the warning");
  check(free.every((s) => !/^(no|unlimited)$/i.test(s.m || "")), "\"no\" and \"unlimited\" are never a time limit");
  check(!osm.spots.some((s) => /[a-z] ?@|\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/.test(((s.f || "") + (s.h || "")).replace(/\u201c.*?\u201d/g, ""))), "no raw charge or hours codes outside quotes");

  // car parks near long strands are linked to the beach, whose middle can be kilometres away
  const km = (a, y, x) => 111.32 * Math.hypot(a.y - y, (a.x - x) * Math.cos(y * Math.PI / 180));
  for (const [name, y, x] of [["Tramore", 52.158, -7.14], ["Banna", 52.337, -9.83], ["Inch", 52.14, -9.98], ["Lahinch", 52.935, -9.35]])
    check(osm.spots.some((s) => s.v && s.v[0] === "beach" && km(s, y, x) < 2.5), `${name}: a car park with no charge is linked to the beach`);
  check(osm.spots.every((s) => !s.v || s.v[2] <= 400), "no viewpoint or beach further than 400 m");

  await Promise.all([
    (async () => { // search: what people type, with and without fadas
      const p = await open(browser), status = () => p.textContent("[data-status]");
      const finds = { "Dun Laoghaire": /Dún Laoghaire/, "Dún Laoghaire": /Dún Laoghaire/, "cork city": /km of Cork\b/, "Limerick City": /km of Limerick/, "Cliffs of Moher": /Cliffs of Moher/i,
        "Inis Mor": /km of Árainn/, "Dublin Zoo": /Dublin Zoo/, "phoenix park": /Phoenix Park/, "Croke Park": /Croke Park/, "Dublin": /km of Dublin\b/, "Bray": /km of Bray\b/, "Galway": /km of Galway/, "Glendalough": /Glendalough/, "Howth": /km of Howth/, "Tramore": /km of Tramore/,
        "Cork": /km of Cork\b/, "Letterkenny": /km of Letterkenny/, "Sandymount": /km of Sandymount/, "Blackrock": /km of Blackrock/, "Newcastle": /km of Newcastle/, "Ballyduff": /km of Ballyduff/ };
      for (const q in finds) { await p.find(q); check(finds[q].test(await status()) && !/No place called/.test(await status()) && (await p.results()).length > 0, `search "${q}" finds it (${(await status()).slice(0, 90)})`); }
      for (const q of ["dublin 8", "D08", "T12", "Grafton Street", "Belfast", "Newry", "xyzzy", "Letterkeny"]) {
        await p.find(q);
        check(/No place called .* not streets or Eircodes/.test(await status()), `search "${q}" says what the search knows (${(await status()).slice(0, 60)})`);
      }
      check(/Letterkenny/.test(await p.textContent("[data-choices]")), "a slip in the spelling gets a suggestion");
      await p.find(""); check(/Type a town/.test(await status()), "an empty search says what to do");
      await p.find("Blackrock");
      const first = await status(), other = p.locator("[data-choices] button").first();
      check(await p.locator("[data-choices] button").count() > 0, "Blackrock offers the other places with that name");
      const name = await other.textContent(); await other.click();
      check(await status() !== first && (await p.inputValue("#pk-place")) === name && await p.isHidden("[data-choices]"), "choosing another Blackrock moves there");
      await p.fill("#pk-place", ""); await p.type("#pk-place", "dun la");
      check(/Dún Laoghaire/.test((await p.$$eval("#pk-places option", (l) => l.map((o) => o.value))).join()), "suggestions while typing ignore fadas");
      check(!p.errors.length, "search: no script errors: " + p.errors);
    })(),
    (async () => { // sunrise and sunset: opening hours never come first, and always carry a warning
      const p = await open(browser);
      const hours = osm.spots.filter((s) => s.v && s.h && !/^all day/.test(s.h) && /^(free|free-limited|check)$/.test(s.c));
      check(hours.length > 0, "the data has car parks with a view and opening hours to test");
      for (const mode of ["rise", "set"]) for (const town of ["Dublin", "Kilkenny", "Wexford", "Bray", "Cork"]) {
        await p.find(town); await p.check(`input[value=${mode}]`, { force: true });
        if (await p.isVisible("[data-next]")) await p.click("[data-next]");
        const r = await p.results();
        const late = r.filter((x) => /Hours: (?!all day, every day|Mon to Sun(, public holidays)?, all day)/.test(x.text));
        check(late.every((x) => /may be shut at sun(rise|set)/.test(x.text)), `${town} ${mode}: opening hours carry a warning`);
        check(!r.length || !late.includes(r[0]), `${town} ${mode}: a car park that may be shut isn't first`);
        check(!/Faces the/.test(r.map((x) => x.text).join()), `${town} ${mode}: no promise about the view`);
      }
    })(),
    (async () => { // groups, labels and words, in several towns
      const p = await open(browser);
      for (const town of ["Letterkenny", "Bray", "Dublin", "Galway", "Wexford"]) {
        await p.find(town);
        const r = await p.results(), firstCheck = r.findIndex((x) => /check who may park/i.test(x.label));
        check(r.length > 0 && r.length <= 10 && r.every((x, i) => x.n === i + 1), `${town}: numbered 1 to ${r.length}`);
        check(r.every((x) => /check who may park/i.test(x.label) === /check who may park/i.test(x.group)), `${town}: "check" car parks only in their own group`);
        check(firstCheck < 0 || r.slice(firstCheck).every((x) => /check who may park/i.test(x.label)), `${town}: the "check" group comes last`);
        check(r.every((x) => /Hours( not recorded|:)|Longest stay|\u00b7/.test(x.text)), `${town}: each row says what is recorded`);
        await p.locator(".pk-row").first().click();
        const d = await p.innerText(".pk-details:not([hidden])");
        check(["Charge", "Who may park", "Hours", "Time limit", "Last checked"].every((k) => d.includes(k)) && /Check the sign when you arrive/.test(d), `${town}: details answer every question, unknowns included`);
        check(await p.locator(".pk-details:not([hidden]) .pk-actions a").first().getAttribute("href").then((h) => /destination=5\d\.\d+,-\d/.test(h)), `${town}: directions go to coordinates in Ireland`);
        check(!/\b(available|vacant|spaces free)\b/i.test(r.map((x) => x.text).join(" ")), `${town}: no claim about empty spaces`);
      }
      const before = (await p.results()).length; await p.click("[data-next]");
      check((await p.results()).length === before + 10 && await p.evaluate(() => document.activeElement.classList.contains("pk-row")), "\"Show 10 more\" adds ten and moves there");
      await p.check("input[value=set]", { force: true });
      check((await p.results()).every((x) => /^(Free|Check)/.test(x.label)), "Sunset lists only car parks with no charge");
      check(!p.errors.length, "no script errors: " + p.errors);
    })(),
    (async () => { // accessible bays: a gap in the data never reads as "none"
      const p = await open(browser);
      check(await p.isHidden("[data-cover]"), "no coverage note until accessible bays are chosen");
      await p.pick("accessible");
      for (const [town, covered] of [["Dublin", true], ["Naas", true], ["Cork", false], ["Letterkenny", false], ["Limerick", false]]) {
        await p.find(town);
        await p.waitForFunction(() => !/^Loading/.test(document.querySelector("[data-cover]").textContent));
        const t = await p.textContent("[data-cover]");
        check(/no accessible bay data near/.test(t) === !covered && /Fingal, Galway City, Kildare\./.test(t), `${town}: coverage note is right (${t.slice(0, 60)})`);
      }
    })(),
    (async () => { // the council file loads only when asked for, and its failure stops nothing else
      const p = await open(browser), asked = [];
      p.on("request", (r) => { if (/official\.json/.test(r.url())) asked.push(r.url()); });
      await p.route("**/official.json", (r) => r.abort());
      await p.find("Bray"); check(!asked.length, "the council file waits until accessible bays are chosen");
      await p.click(".pk-more summary"); await p.click("#pk-c-accessible"); // click, not check: the tick comes off again
      await p.waitForFunction(() => /could not be loaded/.test(document.querySelector("[data-cover]").textContent));
      await p.find("Howth"); check((await p.results()).length > 0 && !(await p.isChecked("#pk-c-accessible")), "without the council file, everything else still works");
    })(),
    (async () => { // the map: asks once, numbers match the list, works from the keyboard, and says when its pictures fail
      const p = await open(browser);
      await p.find("Bray"); await p.click("[data-view=map]");
      check(/address and the area shown/.test(await p.innerText(".pk-map-ask")) && !(await p.locator(".leaflet-container").count()), "the map says what OpenStreetMap will see before it loads");
      await p.click(".pk-map-ask .btn"); await p.waitForSelector(".pk-mark");
      check(!(await p.isVisible(".pk-items")), "on a phone the map takes the list's place");
      const names = await p.$$eval(".pk-mark", (l) => l.map((x) => [x.innerText.trim(), x.getAttribute("aria-label"), x.tabIndex]));
      check(names.length === 10 && names.every((n, i) => n[0] === String(i + 1) && n[1].startsWith(i + 1 + ". ") && n[2] === 0), "ten numbered markers, each named and reachable by keyboard");
      await p.locator(".pk-mark").nth(1).focus(); await p.keyboard.press("Enter");
      check(/^2\. /.test(await p.innerText("[data-card]")), "Enter on marker 2 shows car park 2");
      check(await p.$eval("[data-card]", (e) => e.getBoundingClientRect().bottom <= innerHeight + 1), "the chosen car park's card is on the screen");
      await p.click(".pk-card-nav .btn:last-child"); check(/^3\. /.test(await p.innerText("[data-card]")), "Next goes to car park 3");
      await p.waitForFunction(() => /aren't loading/.test(document.querySelector("[data-tiles]").textContent));
      await p.reload({ waitUntil: "load" }); await p.waitForSelector(".leaflet-container"); check(true, "the choice of the map is remembered");
      check(!p.errors.length, "map: no script errors: " + p.errors);
      const w = await open(browser, { viewport: { width: 1440, height: 900 } });
      await w.find("Bray"); await w.click("[data-view=map]"); await w.click(".pk-map-ask .btn"); await w.waitForSelector(".pk-mark");
      await w.locator(".pk-mark").nth(3).focus(); await w.keyboard.press("Enter");
      check(await w.$$eval(".pk-item", (l) => l.findIndex((x) => x.classList.contains("pk-item--on"))) === 3 && await w.locator(".pk-details:not([hidden])").count() === 1, "on a wide screen a marker opens its row");
      await w.locator(".pk-row").nth(5).click();
      check(await w.$$eval(".pk-mark", (l) => l.findIndex((x) => x.classList.contains("pk-mark--on"))) === 5, "a row lights up its marker");
    })(),
    (async () => { // a shared link opens the place, and the place then leaves the address
      const p = await open(browser); await p.goto("about:blank"); await p.goto(BASE + "/free-parking/#near=blackrock-near-dundalk", { waitUntil: "load" });
      await p.waitForSelector(".pk-item");
      check(/Dundalk/.test(await p.textContent("[data-status]")) && !/#/.test(p.url()), "a shared link opens its place and tidies the address");
    })(),
    (async () => { // the map data or the sun file missing
      const ctx = await browser.newContext(), p = await ctx.newPage(); let block = true;
      await ctx.route("**/parking/osm.json", (r) => block ? r.abort() : r.continue());
      await p.goto(BASE + "/free-parking/"); await p.waitForSelector("[data-status] button"); block = false; await p.click("[data-status] button");
      await p.waitForSelector("#pk-place:not([disabled])"); check(true, "\"Try again\" recovers from a failed download");
      const c2 = await browser.newContext(), q = await c2.newPage(), errs = []; q.on("pageerror", (e) => errs.push(e.message));
      await c2.route("**/assets/sun.js*", (r) => r.abort());
      await q.goto(BASE + "/free-parking/"); await q.waitForSelector("#pk-place:not([disabled])"); await q.fill("#pk-place", "Bray"); await q.click(".pk-field button");
      await q.check("input[value=set]", { force: true });
      check(/sun times didn't load/.test(await q.textContent("[data-sky]")) && !errs.length, "without the sun file, Sunset says so and nothing breaks: " + errs);
    })(),
    (async () => { // location allowed, and refused
      const yes = await open(browser, { geolocation: { latitude: 53.2744, longitude: -9.0491 }, permissions: ["geolocation"] });
      await yes.click("[data-near]"); await yes.waitForSelector(".pk-item");
      check(/km of you/.test(await yes.textContent("[data-status]")), "Near me lists results");
      const no = await open(browser);
      const london = await open(browser, { geolocation: { latitude: 51.5, longitude: -0.12 }, permissions: ["geolocation"] });
      await london.click("[data-near]"); await london.waitForFunction(() => /outside the Republic/.test(document.querySelector("[data-status]").textContent));
      await no.click("[data-near]"); await no.waitForFunction(() => /wasn't shared/.test(document.querySelector("[data-status]").textContent));
      await no.find("Howth"); check((await no.results()).length > 0, "a refused location leaves search working");
    })(),
    ...["light", "dark"].map(async (theme) => {
      for (const width of [320, 360, 390, 768, 1440]) {
        const p = await open(browser, { viewport: { width, height: 900 } }, theme);
        await p.find("Letterkenny"); const top = (await p.results())[0].y;
        check(top <= (width >= 960 ? 520 : 560), `${width}px ${theme}: the first result is on the first screen (${Math.round(top)} px)`);
        await p.locator(".pk-row").first().click(); await p.pick("accessible");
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
