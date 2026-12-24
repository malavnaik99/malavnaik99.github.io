// Language test in a real browser (run by hand after changes to the header, the languages or the design; needs Playwright + Chromium).
//   node scripts/lang_test.js http://localhost:4000      (a local build)   or   node scripts/lang_test.js https://malavnaik.com
//   1. every Gujarati and Hindi page at ten widths in both themes: loads, no script errors, nothing sticks out sideways, no clipped words in buttons
//   2. the language menu: same page in every language, the current one marked, keyboard, Escape, click outside, kept #part, works without JavaScript
//   3. pages without a translation say "automatic", and nobody is ever sent to another language on their own
//   4. the theme is kept when the language changes, and English pages never download the Gujarati or Hindi font
const { chromium } = require("playwright");
const base = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
const PATHS = ["/", "/rent/", "/cost-rental/", "/employment-permits/", "/free-parking/", "/india-eu-trade/"];
const WIDTHS = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const bad = []; const ok = (t, m) => { if (!t) bad.push(m); };

(async () => {
  const b = await chromium.launch();
  const open = async (o = {}) => {
    const c = await b.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 900 }, ...o }), p = await c.newPage();
    await p.route(/goatcounter|zgo\.at|cloudflareinsights|websitelaunches|api\.github/, (r) => r.abort());
    p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); return p;
  };
  const sweep = async (lang, colorScheme) => {
    const p = await open({ colorScheme });
    for (const path of PATHS) {
      const r = await p.goto(`${base}/${lang}${path}`); const at = `/${lang}${path} ${colorScheme}`;
      ok(r.status() === 200, `${at}: status ${r.status()}`);
      ok(await p.evaluate((l) => document.documentElement.lang === l && document.querySelectorAll("h1").length === 1, lang), `${at}: wrong language or not one h1`);
      ok(await p.evaluate((t) => document.documentElement.dataset.theme === t, colorScheme), `${at}: wrong theme`);
      for (const width of WIDTHS) {
        await p.setViewportSize({ width, height: 900 });
        const s = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth,
          cut: [...document.querySelectorAll(".btn, .icon-btn, .site-nav a, h1, h2, h3")].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent.trim().slice(0, 30)),
          head: document.querySelector(".site-header").offsetHeight }));
        ok(s.over <= 0, `${at} ${width}px: ${s.over}px sideways scroll`); ok(!s.cut.length, `${at} ${width}px: clipped ${s.cut}`); ok(s.head < 80, `${at} ${width}px: header wraps (${s.head}px)`);
      }
    }
    ok(!p.errors.length, `/${lang}/ ${colorScheme}: ${p.errors}`); await p.context().close();
  };
  const menu = async () => {
    const p = await open({ colorScheme: "light", locale: "gu-IN" }); let fonts = [];
    p.on("request", (r) => { if (/noto-sans/.test(r.url())) fonts.push(r.url()); });
    const items = () => p.$$eval(".lang-menu a", (a) => a.map((x) => x.lang + (x.getAttribute("aria-current") ? "*" : "") + new URL(x.href).pathname));
    for (const path of PATHS) {
      await p.goto(base + path);
      ok(new URL(p.url()).pathname === path, `${path}: a Gujarati browser was sent to ${p.url()}`);
      ok((await items()).join() === `en*${path},gu/gu${path},hi/hi${path}`, `${path}: menu shows ${await items()}`);
    }
    await p.goto(base + "/work/");
    ok(await p.$$eval(".lang-menu a[data-auto] small", (s) => s.length === 2 && s.every((x) => /Google/.test(x.textContent))), "/work/: automatic translation isn't labelled");
    await p.click(".lang-menu summary"); await p.waitForTimeout(300); ok(!fonts.length, `English pages download ${fonts}`);
    await p.goto(base + "/rent/#compare"); await p.click(".theme-btn");
    await p.focus(".lang-menu summary"); await p.keyboard.press("Enter"); ok(await p.$eval(".lang-menu", (d) => d.open), "the menu doesn't open by keyboard");
    await p.keyboard.press("Escape"); ok(!(await p.$eval(".lang-menu", (d) => d.open)) && await p.evaluate(() => document.activeElement.matches(".lang-menu summary")), "Escape doesn't close the menu and keep the focus");
    await p.click(".lang-menu summary"); await p.mouse.click(300, 500); ok(!(await p.$eval(".lang-menu", (d) => d.open)), "a click elsewhere doesn't close the menu");
    await p.focus(".lang-menu summary"); await p.keyboard.press("Enter"); await p.keyboard.press("Tab"); await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); await p.waitForURL("**/gu/rent/**");
    ok(p.url().endsWith("/gu/rent/#compare") && await p.evaluate(() => document.documentElement.dataset.theme === "dark"), `theme or #part lost: ${p.url()}`);
    await p.reload(); ok(await p.evaluate(() => document.documentElement.lang === "gu"), "a reload loses the language");
    await p.click(".lang-menu summary"); await p.click('.lang-menu a[lang="hi"]'); await p.waitForURL("**/hi/rent/**"); await p.click(".brand"); await p.waitForURL("**/hi/");
    await p.click(".lang-menu summary"); await p.click('.lang-menu a[lang="en"]'); await p.waitForURL(base + "/"); ok(!p.errors.length, `menu: ${p.errors}`); await p.context().close();
    const q = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
    await q.goto(base + "/cost-rental/"); await q.click(".lang-menu summary"); await q.click('.lang-menu a[lang="hi"]'); await q.waitForURL("**/hi/cost-rental/"); await q.context().close();
  };
  await Promise.all([sweep("gu", "light"), sweep("gu", "dark"), sweep("hi", "light"), sweep("hi", "dark"), menu()]);
  await b.close(); console.log(bad.length ? bad.join("\n") : "Language checks passed: 12 pages, 10 widths, both themes, and the menu."); process.exit(bad.length ? 1 : 0);
})();
