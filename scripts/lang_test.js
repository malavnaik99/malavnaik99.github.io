// Language test in a real browser (run by hand after changes to the header, the languages or the design; needs Playwright + Chromium).
//   node scripts/lang_test.js http://localhost:4000      (a local build)   or   node scripts/lang_test.js https://malavnaik.com
//   1. every Gujarati and Hindi page at ten widths in both themes: loads, no script errors, nothing sticks out sideways, no clipped words in buttons
//   2. the language menu: same page in every language, the current one marked, keyboard, Escape, click outside, kept #part, works without JavaScript
//   3. pages without a translation say "automatic", and nobody is ever sent to another language on their own
//   5. the rent tool in Gujarati and Hindi: the same figures as the English tool for 14 saved links and every state it can be in,
//      no English sentence left on the page, and errors, search and the language menu work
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
    ok(/\/gu\/rent\/\?area=dublin&beds=all#compare$/.test(p.url()) && await p.evaluate(() => document.documentElement.dataset.theme === "dark"), `theme or #part lost: ${p.url()}`);
    await p.reload(); ok(await p.evaluate(() => document.documentElement.lang === "gu"), "a reload loses the language");
    await p.click(".lang-menu summary"); await p.click('.lang-menu a[lang="hi"]'); await p.waitForURL("**/hi/rent/**"); await p.click(".brand"); await p.waitForURL("**/hi/");
    await p.click(".lang-menu summary"); await p.click('.lang-menu a[lang="en"]'); await p.waitForURL(base + "/"); ok(!p.errors.length, `menu: ${p.errors}`); await p.context().close();
    const q = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
    await q.goto(base + "/cost-rental/"); await q.click(".lang-menu summary"); await q.click('.lang-menu a[lang="hi"]'); await q.waitForURL("**/hi/cost-rental/"); await q.context().close();
  };
  // ---- The rent tool ----
  const LINKS = ["", "?area=cork-city&beds=2", "?area=galway-city&beds=1&compare=dublin,leitrim&budget=1500", "?area=donegal&beds=4", "?area=dublin&beds=3&compare=cork", "?area=mayo&budget=900",
    "?area=dublin-8&beds=2", "?area=dublin-1", "?area=tullow-carlow&beds=1", "?area=graiguecullen-carlow&beds=4&compare=carlow", "?area=abbeyfeale-limerick&beds=3&compare=limerick,kerry", "?area=dingle-kerry&beds=1&budget=20000", "?area=leitrim&beds=1&budget=100", "?area=waterford-city&beds=3&budget=1300"];
  const parts = ["#snap", "#chips", "#readOut", "#affordText", "#affordMeter", "#affordHow", "#compareSum", "#compareNote", "#compareTable", "#finderCount", "#finderList", "#finderMore", "#trendTable"];
  const read = (p) => p.evaluate((ids) => {
    // Every figure in each part, sorted: a language may put them in another order. The words "1 year" and "No" carry no figure in English.
    const nums = (e) => (e.hidden ? "" : e.innerText || e.textContent).replace(/H[12] /g, " ").replace(/^No (?=whole|towns)/, "0 ").match(/[+−]?€?\d[\d,.]*%?/g) || [];
    const clean = (n) => n.replace(/[.,]+$/, "");
    const main = document.querySelector("#rr"), texts = [];
    const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (!n.parentElement.closest("script,style")) texts.push(n.nodeValue);
    main.querySelectorAll("[aria-label],[placeholder],[aria-valuetext]").forEach((e) => texts.push(e.getAttribute("aria-label"), e.placeholder, e.getAttribute("aria-valuetext")));
    return { nums: ids.map((id) => nums(document.querySelector(id)).map(clean).sort().join(" ")), texts: texts.filter(Boolean).map((t) => t.trim()) };
  }, parts);
  const OK_ENGLISH = /^(Add this rent box to your website|[^a-z]*|.*(Residential Tenancies Board|Central Statistics Office).*)$/;
  const tool = async (lang) => {
    const en = await open(), p = await open(), words = new Set();
    await p.goto(base + "/rent/"); await p.waitForFunction(() => !document.querySelector("#place").disabled);
    const names = await p.evaluate(async () => (await (await fetch("/data/rent/rents.json")).json()).places.flatMap((x) => [x.name, x.county]).join(" ").toLowerCase());
    const left = (texts, at) => texts.forEach((t) => {
      const e = t.replace(/“[^”]*”/g, "").match(/[A-Za-z][A-Za-z'’-]*(?:[ ,]+[A-Za-z][A-Za-z'’-]*)*/g) || [];
      e.forEach((x) => { const own = x.split(/[ ,]+/).filter((y) => /^[a-z]{2,}$/.test(y) && !names.includes(y)); if (own.length && !OK_ENGLISH.test(t)) words.add(`${at}: “${x.slice(0, 60)}”`); });
    });
    const both = async (f) => { for (const q of [en, p]) { await f(q); await q.waitForTimeout(40); } };
    const same = async (at) => { const a = await read(en), b = await read(p); parts.forEach((id, i) => ok(a.nums[i] === b.nums[i], `/${lang}/rent/ ${at} ${id}: English ${a.nums[i].slice(0, 90)} | ${lang} ${b.nums[i].slice(0, 90)}`)); left(b.texts, at); };
    for (const l of LINKS) {
      await Promise.all([en.goto(base + "/rent/" + l), p.goto(`${base}/${lang}/rent/${l}`)]);
      for (const q of [en, p]) await q.waitForFunction(() => document.querySelector("#affordText").textContent && !document.querySelector("#place").disabled);
      await same(l || "start");
    }
    await both(async (q) => { await q.goto(q === en ? base + "/rent/?area=galway-city&compare=mayo&budget=1400" : `${base}/${lang}/rent/?area=galway-city&compare=mayo&budget=1400`); await q.waitForFunction(() => document.querySelector("#affordText").textContent); });
    for (const [at, f] of [["own pay", (q) => q.fill("#myPay", "2500")], ["short", (q) => q.fill("#myPay", "900")], ["shared", (q) => q.check('input[name="people"][value="3"]', { force: true })], ["bad pay", (q) => q.fill("#myPay", "abc")], ["typical, shared", (q) => q.fill("#myPay", "")],
      ["older too", (q) => q.check("#fold")], ["counties", (q) => q.selectOption("#fcounty", "*")], ["one county", (q) => q.selectOption("#fcounty", "Cork")], ["bad budget", (q) => q.fill("#budget", "99999")], ["no budget", (q) => q.fill("#budget", "")], ["5 years", (q) => q.check('input[name="range"][value="10"]', { force: true })]]) { await both(f); await same(at); }
    ok(/2,800/.test(await p.evaluate(() => { const i = document.querySelector("#myPay"); i.value = "x"; i.dispatchEvent(new Event("input")); return document.querySelector("#payError").textContent; })), `/${lang}/rent/: no pay error`);
    // search: English letters find a place; other letters say what to do
    await p.fill("#place", "galwya"); left((await read(p)).texts, "search list"); await p.keyboard.press("Enter"); ok(/Galway/.test(await p.textContent("#rentWhere")), `/${lang}/rent/: "galwya" doesn't find Galway`);
    await p.fill("#place", lang === "gu" ? "ડબ્લિન" : "डबलिन"); await p.keyboard.press("Enter"); ok(await p.isVisible("#placeError") && !(await p.$eval("#placeError", (e) => /No place/.test(e.textContent))), `/${lang}/rent/: a name in ${lang} letters gives no help`);
    await p.goto(`${base}/${lang}/rent/?area=mayo&beds=2`); await p.waitForFunction(() => /Mayo/.test(document.querySelector("#rentWhere").textContent));
    await p.click(".lang-menu summary"); await p.click('.lang-menu a[lang="en"]'); await p.waitForURL(/\/rent\/\?area=mayo&beds=2/); ok(new URL(p.url()).pathname === "/rent/", "the menu loses the chosen place");
    await p.route("**/rents.json", (r) => r.abort()); await p.goto(`${base}/${lang}/rent/`); await p.waitForSelector(".rr-failed", { state: "attached" }); left((await read(p)).texts, "no data");
    ok(!words.size, `/${lang}/rent/ still has English:\n  ${[...words].slice(0, 25).join("\n  ")}`); ok(!p.errors.length, `/${lang}/rent/: ${p.errors}`);
    await en.context().close(); await p.context().close();
  };
  await Promise.all([tool("gu"), tool("hi"), sweep("gu", "light"), sweep("gu", "dark"), sweep("hi", "light"), sweep("hi", "dark"), menu()]);
  await b.close(); console.log(bad.length ? bad.join("\n") : "Language checks passed: 12 pages, 10 widths, both themes, the menu, and the rent tool."); process.exit(bad.length ? 1 : 0);
})();
