// Re-takes the screenshots of the India–EU guide shown on its case study (/projects/india-eu-trade/), light theme:
//   phone (360 px wide, 424×749 WebP; also the "Screens" tab on /work/): images/projects/india-eu-trade/india-eu-trade-{1,2,3}.webp
//     1. the top of the guide   2. the EU → India food and drink row, open   3. the Partner Finder's results
//   desktop (1440×900 window, 1200×750 WebP, plus a 600×375 copy named …-600.webp): images/projects/india-eu-trade/desktop-{guide,journeys,sectors,finder}.webp
// Run it after a change that alters what these show, then check their alt text and captions in _projects/india-eu-trade.md
// (screenshots: and case_shots:).
// Needs Playwright (preinstalled in Claude Code cloud sessions) and Python with Pillow (to save WebP).
// Usage: build the site, serve it (python3 -m http.server 4000 -d _site), then
//   node scripts/trade_screenshots.js http://localhost:4000
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const os = require("os"), fs = require("fs"), path = require("path");
const base = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
const out = path.join(__dirname, "..", "images", "projects", "india-eu-trade");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trade-shots-"));
const PHONE = { viewport: { width: 360, height: 636 }, size: [424, 749] };
const DESK = { viewport: { width: 1440, height: 900 }, size: [1200, 750] };
const SHOTS = [
  { dev: PHONE, name: "india-eu-trade-1", url: "/india-eu-trade/", at: null },
  { dev: PHONE, name: "india-eu-trade-2", url: "/india-eu-trade/export-to-india/", at: '.tr-duty[data-sector="food"]', open: true },
  { dev: PHONE, name: "india-eu-trade-3", url: "/india-eu-trade/?role=eu-buyer&sector=textiles&need=supplier", at: "#tr-results" },
  { dev: DESK, name: "desktop-guide", url: "/india-eu-trade/", at: null },
  { dev: DESK, name: "desktop-journeys", url: "/india-eu-trade/", at: "#journeys" },
  { dev: DESK, name: "desktop-sectors", url: "/india-eu-trade/", at: "#sectors" },
  { dev: DESK, name: "desktop-finder", url: "/india-eu-trade/?role=eu-buyer&sector=textiles&need=supplier", at: '[data-step="need"]' },
];

(async () => {
  const browser = await chromium.launch();
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: s.dev.viewport, deviceScaleFactor: 2, colorScheme: "light" });
    await page.goto(base + s.url, { waitUntil: "load" });
    if (s.at) {
      // Keep the site header and the "On this page" bar from covering the part being shown.
      await page.addStyleTag({ content: ".site-header, .tr-onpage { position: static !important; }" });
      if (s.open) await page.$eval(s.at + " details", (el) => { el.open = true; });
      await page.$eval(s.at, (el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 24));
    }
    await page.waitForTimeout(400);
    const png = path.join(tmp, s.name + ".png");
    await page.screenshot({ path: png });
    await page.close();
    const webp = path.join(out, s.name + ".webp");
    const save = (file, w, h) => execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').resize((int(sys.argv[3]), int(sys.argv[4])), Image.LANCZOS).save(sys.argv[2], 'WEBP', quality=82, method=6)", png, file, String(w), String(h)]);
    save(webp, s.dev.size[0], s.dev.size[1]);
    console.log("Saved " + path.relative(process.cwd(), webp));
    // Desktop shots also get a half-size copy (…-600.webp): phones and the small gallery load it instead of the full one.
    if (s.dev === DESK) { const small = webp.replace(/\.webp$/, "-600.webp"); save(small, 600, 375); console.log("Saved " + path.relative(process.cwd(), small)); }
  }
  await browser.close();
})();
