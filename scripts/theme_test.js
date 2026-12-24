// Theme, header and footer test in a real browser (run by hand after design changes; needs Playwright + Chromium).
//   node scripts/theme_test.js http://localhost:4000      (a local build)   or   node scripts/theme_test.js https://malavnaik.com
// Checks, on representative pages, in both themes, at phone / tablet / laptop / large widths:
//   the theme is set before the page body exists (no flash of the wrong theme), nothing sticks out sideways,
//   no script errors, readable text in the header and footer, and the current page is marked in the menu.
// Then: the choice is remembered across pages and reloads, the system setting is followed until the visitor chooses,
// the phone menu opens, says "Close", and closes with Escape, and the home page's threshold field and receipts work. Prints PASS/FAIL lines; exit 1 on any failure.
const { chromium, devices } = require("playwright");

const BASE = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
const PAGES = ["/", "/work/", "/labs/", "/writing/", "/ireland-guides/", "/about/", "/resume/", "/blog/azure-sql-migration-25-percent/", "/blog/dublin-bikes-data-pipeline/",
  "/projects/india-eu-trade/", "/projects/dublin-bikes-pipeline/", "/projects/moderation-classifier/", "/projects/ask-the-dsa/", "/projects/skillbot/", "/projects/irish-rents/", "/projects/gmail-auto-reply/", "/projects/bounce-chef/", "/india-eu-trade/", "/cost-rental/", "/free-parking/", "/labs/rsa/", "/rent/", "/employment-permits/", "/now/", "/projects/blog-automation-bot/", "/rent-tax-credit/"];
const WIDTHS = [375, 768, 1280, 1680];
const BG = { light: "rgb(247, 248, 245)", dark: "rgb(15, 22, 19)" };
// Requests this test can't control (outside hosts blocked in some networks): not site errors.
const IGNORE = /Failed to load resource|ERR_|net::|gc\.zgo\.at|websitelaunches|cloudflareinsights|tile\.openstreetmap|jsdelivr|youtube/i;

let failed = 0;
const check = (ok, what) => { if (!ok) failed++; if (!ok || process.env.VERBOSE) console.log((ok ? "PASS " : "FAIL ") + what); };

// Contrast ratio of two "rgb(...)" colours (WCAG formula).
const contrast = (a, b) => {
  const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05);
};

(async () => {
  const browser = await chromium.launch();
  for (const theme of ["light", "dark"]) {
    for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await ctx.addInitScript((t) => {
        try { localStorage.setItem("theme", t); } catch (e) {}
        // Record the theme at the moment <body> appears: if it is already right, the page never paints the wrong one.
        new MutationObserver((m, o) => { if (document.body) { window.__themeAtBody = document.documentElement.dataset.theme; o.disconnect(); } })
          .observe(document, { childList: true, subtree: true });
      }, theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => { if (m.type() === "error" && !IGNORE.test(m.text())) errors.push(m.text()); });
      for (const path of PAGES) {
        const where = `${path} ${theme} ${width}px`;
        errors.length = 0;
        const res = await page.goto(BASE + path, { waitUntil: "load" });
        check(res && res.ok(), `${where}: page loads`);
        const r = await page.evaluate(() => {
          const cs = (sel, prop) => { const el = document.querySelector(sel); return el ? getComputedStyle(el)[prop] : null; };
          const visibleBg = (el) => { for (; el; el = el.parentElement) { const b = getComputedStyle(el).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; } return getComputedStyle(document.body).backgroundColor; };
          const pair = (sel) => { const el = document.querySelector(sel); return el ? [getComputedStyle(el).color, visibleBg(el)] : null; };
          return {
            atBody: window.__themeAtBody, theme: document.documentElement.dataset.theme,
            bg: cs("body", "backgroundColor"), overflow: document.documentElement.scrollWidth - innerWidth,
            current: [...document.querySelectorAll(".site-nav ul:not(.nav-tools) a[aria-current]")].map((a) => a.getAttribute("href")),
            pairs: { "header name": pair(".brand-name"), "menu link": pair(".site-nav a"), "footer link": pair(".site-footer ul a"),
              "footer label": pair(".site-footer .label"), "body text": pair("main p") },
            bar: (document.querySelector('meta[name="theme-color"]') || {}).content,
          };
        });
        check(r.atBody === theme, `${where}: theme set before the page appears (was ${r.atBody})`);
        check(r.theme === theme && r.bg === BG[theme], `${where}: page background is the ${theme} one (${r.bg})`);
        check(r.overflow <= 1, `${where}: nothing sticks out sideways (${r.overflow}px)`);
        check(errors.length === 0, `${where}: no script errors ${errors.join(" | ")}`);
        check(r.bar === (theme === "light" ? "#F7F8F5" : "#0F1613"), `${where}: phone browser bar colour (${r.bar})`);
        for (const [name, p] of Object.entries(r.pairs)) if (p) {
          const c = contrast(p[0], p[1]);
          check(c >= 4.5, `${where}: ${name} readable (contrast ${c.toFixed(1)}:1)`);
        }
        const section = { "/work/": "/work/", "/labs/": "/labs/", "/writing/": "/writing/", "/blog/azure-sql-migration-25-percent/": "/writing/",
          "/ireland-guides/": "/ireland-guides/", "/rent/": "/ireland-guides/", "/about/": "/about/", "/projects/india-eu-trade/": "/work/", "/india-eu-trade/": "/work/", "/employment-permits/": "/ireland-guides/",
          "/labs/rsa/": "/labs/", "/rent-tax-credit/": "/ireland-guides/", "/resume/": "/resume/" }[path];
        // The focus outline colour links in the footer get (the --focus setting there), against the footer's background.
        const ring = await page.evaluate(() => { const a = document.querySelector(".site-footer ul a"), x = document.createElement("i");
          x.style.color = getComputedStyle(a).getPropertyValue("--focus").trim().split(/\s+/).slice(2).join(" "); a.append(x);
          const o = getComputedStyle(x).color; x.remove(); return [o, getComputedStyle(document.querySelector(".site-footer")).backgroundColor]; });
        check(contrast(ring[0], ring[1]) >= 3, `${where}: footer focus outline visible on the dark footer (${contrast(ring[0], ring[1]).toFixed(1)}:1)`);
        if (section) check(r.current.length === 1 && r.current[0] === section, `${where}: menu marks ${section} as the current page (${r.current})`);
      }
      await ctx.close();
    }
  }

  // Words that only make sense in a state the page isn't in must not be in the page text (search engines read hidden text).
  for (const [path, words] of [["/work/", "No projects of this type yet"], ["/", "Live data unavailable"]]) {
    const html = await (await fetch(BASE + path)).text();
    check(!html.includes(words), `${path}: "${words}" is not in the page text`);
  }

  // Bike map with the live feed unreachable: it says what it shows instead, and from when (never just "unavailable").
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await c.route(/huggingface\.co/, (r) => r.abort());
    const pg = await c.newPage(); await pg.goto(BASE + "/");
    await (await pg.$("[data-sky-root]")).scrollIntoViewIfNeeded(); await pg.waitForTimeout(5000);
    await pg.click("text=Explore the live map"); await pg.waitForTimeout(1000);
    const note = await pg.$eval("[data-sky-nolive]", (e) => (e.hidden ? "" : e.textContent));
    check(/^Not live right now: showing the saved snapshot from \w{3} \d+ \w{3}, \d\d:\d\d\.$/.test(note), `bike map without the live feed says what it shows: "${note}"`);
    await c.close();
  }

  // Home page: the threshold field works by keyboard and by dragging, reads as a picture without JavaScript, and every
  // link on the page that points inside the site exists (with its #part).
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } }), pg = await c.newPage();
    await pg.goto(BASE + "/"); await pg.waitForFunction(() => window.islands && window.islands.field && document.querySelector(".hm-ctl input").hasAttribute("aria-valuetext"));
    const read = () => pg.$$eval(".hm-read dd", (d) => d.map((x) => +x.textContent));
    const [caught, missed, wrong] = await read(), total = caught + missed;
    await pg.focus(".hm-ctl input"); await pg.keyboard.press("End");
    const end = await read();
    check(end[0] < caught && end[2] < wrong && end[0] + end[1] === total, `threshold field: End key moves the line (${end})`);
    check((await pg.getAttribute(".hm-ctl input", "aria-valuetext")).includes(`${end[0]} of ${total} toxic comments caught`), "threshold field: the slider says its results to screen readers");
    const b = await (await pg.$(".hm-field")).boundingBox();
    await pg.mouse.move(b.x + b.width * 0.95, b.y + 50); await pg.mouse.down(); await pg.mouse.move(b.x + b.width * 0.75, b.y + 60, { steps: 4 }); await pg.mouse.up();
    const drag = await read(), squares = await pg.$$eval(".hm-field .hit, .hm-field .wrong, .hm-field .miss", (p) => p.map((x) => (x.getAttribute("d").match(/M/g) || []).length));
    check(drag[0] > caught && drag[2] > wrong, `threshold field: dragging moves the line (${drag})`);
    check(squares[0] === drag[2] && squares[1] === drag[0] && squares[2] === drag[1], `threshold field: squares drawn match the numbers (${squares} / ${drag})`);
    await pg.focus(".hm-proof summary"); await pg.keyboard.press("Enter");
    check(await pg.isVisible(".hm-proof .receipt-card"), "How it was measured opens with the keyboard");
    const links = await pg.$$eval("main a[href]", (a) => [...new Set(a.map((x) => x.href))].filter((h) => h.startsWith(location.origin)));
    for (const h of links) {
      const [url, id] = h.split("#"), res = await fetch(url), html = await res.text();
      check(res.ok && (!id || html.includes(`id="${id}"`)), `home page link works: ${h}`);
    }
    // Apps and games: four cards, each a Google Play link marked as coming from the home page, and the button opens the Work page on its apps.
    const plays = await pg.$$eval(".hm-apps li a", (a) => a.map((x) => x.href));
    check(plays.length === 4 && new Set(plays).size === 4 && plays.every((h) => /^https:\/\/play\.google\.com\/store\/apps\/details\?id=[\w.]+&referrer=.*utm_medium%3Dhome/.test(h)), `apps section: four Google Play links (${plays.length})`);
    await pg.click(".hm-apps .btn"); await pg.waitForSelector("[data-type-filter=apps][aria-pressed=true]");
    check(await pg.locator(".wk-apps li:visible").count() === 4 && await pg.locator(".wk-main:visible").count() === 0, "apps section: the button opens the Work page showing only apps and games");
    // The map's files wait until the visitor is near it; the footer leaves contact details to the section above it, here only.
    const early = []; const p3 = await c.newPage(); p3.on("request", (r) => { if (/hero-map|sky|outlines|api\.github/.test(r.url())) early.push(r.url()); });
    await p3.goto(BASE + "/"); await p3.waitForTimeout(3500);
    check(early.length === 0, `bike map files wait until the visitor is near the map (${early.length} loaded early)`);
    await p3.$eval("[data-sky-root]", (e) => e.scrollIntoView()); await p3.waitForTimeout(3000);
    check(early.some((u) => /hero-map/.test(u)), "bike map files load once the visitor is near");
    check(await p3.locator(".site-footer a[href^='mailto:']").count() === 0 && await p3.locator("#contact a[href^='mailto:']").count() === 1, "home page: one contact block, none in the footer");
    await p3.goto(BASE + "/about/"); check(await p3.locator(".site-footer a[href^='mailto:']").count() === 1, "other pages keep the email in the footer");
    const raw = await (await fetch(BASE + "/contact/")).text();
    check(raw.includes("mailto:malav@malavnaik.com") && !raw.includes("email-protection"), "the email is readable in the page source (not scrambled by Cloudflare)");
    await c.close();
    // Small phones: the name shows and the main button stays on one line.
    for (const width of [320, 360, 375]) {
      const s = await browser.newContext({ viewport: { width, height: 740 } }), ps = await s.newPage(); await ps.goto(BASE + "/");
      const r = await ps.evaluate(() => { const n = document.querySelector(".brand-name").getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(document.querySelector(".hm-actions .btn"));
        return [n.width, new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size, document.querySelector(".site-header").getBoundingClientRect().height]; });
      check(r[0] > 40 && r[1] === 1 && r[2] < 80, `${width}px: name visible, main button on one line, header on one row (${r.map(Math.round)})`);
      await s.close();
    }
    // Touch: scrolling past the field leaves the line alone; a sideways drag and a tap move it.
    const t = await browser.newContext({ ...devices["Pixel 7"] }), pt = await t.newPage(), cd = await t.newCDPSession(pt);
    await pt.goto(BASE + "/"); await pt.waitForFunction(() => document.querySelector(".hm-ctl input").hasAttribute("aria-valuetext"));
    const line = () => pt.textContent(".hm-ctl output");
    const swipe = async (fx, fy, tx, ty) => {
      await pt.$eval(".hm-field", (e) => e.scrollIntoView({ block: "center" })); await pt.waitForTimeout(200);
      const q = await (await pt.$(".hm-field")).boundingBox(), at = (x, y) => [{ x: q.x + q.width * x, y: q.y + q.height * y }];
      await cd.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(fx, fy) });
      for (let i = 1; i <= 8 && (fx !== tx || fy !== ty); i++) { await cd.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(fx + (tx - fx) * i / 8, fy + (ty - fy) * i / 8) }); await pt.waitForTimeout(16); }
      await cd.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await pt.waitForTimeout(300);
      return line();
    };
    const t0 = await line(), t1 = await swipe(0.4, 0.9, 0.42, 0.1), t2 = await swipe(0.92, 0.5, 0.75, 0.52), t3 = await swipe(0.97, 0.5, 0.97, 0.5);
    check(t1 === t0, `touch: scrolling past the squares doesn't move the line (${t0} -> ${t1})`);
    check(t2 !== t0 && t3 !== t2, `touch: a sideways drag and a tap move the line (${t0} -> ${t2} -> ${t3})`);
    await t.close();
    const off = await browser.newContext({ javaScriptEnabled: false }), p2 = await off.newPage();
    await p2.goto(BASE + "/");
    check(await p2.isVisible(".hm-field") && !(await p2.isVisible(".hm-ctl")) && +(await p2.textContent(".hm-read dd")) === caught, "without JavaScript: the field is a picture, with no dead slider");
    await off.close();
  }

  // Cost Rental: the answer at the top matches the list, a filter goes in the address, is remembered, and can be cleared.
  for (const width of [360, 1280]) {
    const cr = await browser.newContext({ viewport: { width, height: 800 } }), pc = await cr.newPage();
    await pc.goto(BASE + "/cost-rental/"); await pc.waitForSelector("[data-list=closed] [data-state]", { state: "attached" });
    const now = () => pc.evaluate(() => ({ open: document.querySelectorAll("[data-list=open] [data-scheme]").length, says: document.querySelector("[data-answer]").innerText,
      shown: document.querySelectorAll("[data-list=open] [data-scheme]:not([hidden])").length}));
    const a = await now();
    check(a.says.startsWith(a.open ? a.open + " scheme" : "No scheme"), `cost rental at ${width}px: "${a.says}" with ${a.open} open`);
    {
      const county = pc.locator("select[name=county]"), pick = async () => { if (width < 640) await pc.click("[data-filters-toggle]"); await county.selectOption({ index: 1 }); };
      await pick(); check(/[?&]county=/.test(pc.url()), `cost rental at ${width}px: the filter is in the address, to share`);
      await pc.goto(BASE + "/cost-rental/"); await pc.waitForSelector("[data-list=closed] [data-state]", { state: "attached" });
      check(await county.inputValue() !== "", `cost rental at ${width}px: the county is remembered`);
      await pc.click("[data-filters-clear]"); check(await county.inputValue() === "" && (await now()).shown === a.open, `cost rental at ${width}px: clearing the filters shows every scheme`);
    }
    // the checker: one question at a time on phones, a result, and a "Link copied" message that floats over the page (its styling was lost once)
    await pc.goto(BASE + "/cost-rental/eligibility/"); await pc.waitForSelector(".crx-ind", { state: "attached" });
    const seen = () => pc.locator(".crx-step:visible").count();
    check(await seen() === (width < 640 ? 1 : 6), `cost rental checker at ${width}px: ${await seen()} question(s) shown`);
    for (const pick of ["where=dublin", "living=yes", "", "pay0", "owns=no", "support=no"]) {
      if (pick === "pay0") await pc.fill("[name=pay0]", "50000"); else if (pick) await pc.locator(`label:has([name=${pick.split("=")[0]}][value=${pick.split("=")[1]}])`).click();
      if (width < 640) await pc.click("[data-next]");
    }
    check(/likely to meet/.test(await pc.locator("[data-verdict]:visible").innerText()), `cost rental checker at ${width}px: the result shows`);
    await pc.click("[data-copy]").catch(() => {});
    check(await pc.$eval(".crx-toast", (e) => getComputedStyle(e).position) === "fixed", `cost rental checker at ${width}px: messages float over the page`);
    await cr.close();
  }

  // Remembered choice, system setting, no reload, phone menu.
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(BASE + "/work/");
  check(await page.evaluate(() => document.documentElement.dataset.theme) === "dark", "no saved choice + system dark: page is dark");
  await page.evaluate(() => { window.__noReload = 1; });
  await page.click(".theme-btn");
  check(await page.evaluate(() => document.documentElement.dataset.theme === "light" && window.__noReload === 1), "theme button switches to light without reloading");
  check(await page.getAttribute(".theme-btn", "aria-pressed") === "false", "theme button reports its state (aria-pressed)");
  await page.goto(BASE + "/about/");
  check(await page.evaluate(() => document.documentElement.dataset.theme) === "light", "light choice remembered on the next page, over the system's dark");
  await page.reload();
  check(await page.evaluate(() => document.documentElement.dataset.theme) === "light", "light choice remembered after a reload");
  const menu = page.locator(".menu-btn");
  await menu.click();
  check(await menu.getAttribute("aria-expanded") === "true" && (await menu.textContent()).trim() === "Close" && await page.isVisible(".site-nav a[href='/work/']"), "phone menu opens and says Close");
  await page.keyboard.press("Escape");
  check(await menu.getAttribute("aria-expanded") === "false" && await page.evaluate(() => document.activeElement.classList.contains("menu-btn")) && !(await page.isVisible(".site-nav a[href='/work/']")),
    "Escape closes the phone menu and puts focus back on the button");
  await menu.focus(); await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  check(await page.evaluate(() => !!document.activeElement.closest(".site-nav")), "keyboard: Enter opens the menu, Tab moves into it");
  check(await page.locator(".nav-tools a:visible").count() === 5, "phone menu lists the five tools");
  await ctx.close();
  // Text enlarged to 200% on the narrowest phones: no page wider than the screen (a phone zooms out to fit, so innerWidth grows too), and never half a name.
  for (const width of [320, 390]) {
    const c = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true }), pg = await c.newPage();
    for (const path of ["/", "/rent/", "/cost-rental/", "/cost-rental/eligibility/", "/employment-permits/", "/free-parking/", "/india-eu-trade/", "/hi/rent/"]) {
      await pg.goto(BASE + path);
      await pg.evaluate(() => document.documentElement.style.setProperty("font-size", "200%", "important")); await pg.waitForTimeout(400);
      const [wide, cut] = await pg.evaluate(() => { const n = document.querySelector(".brand-name"); return [Math.max(document.documentElement.scrollWidth, innerWidth), !n.closest(".brand-tight") && n.scrollWidth > n.clientWidth + 1]; });
      check(wide === width && !cut, `${path} ${width}px, text at 200%: fits the screen (${wide}px), name whole or hidden`);
    }
    await c.close();
  }
  await browser.close();
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll theme, header and footer checks passed.");
  process.exit(failed ? 1 : 0);
})();
