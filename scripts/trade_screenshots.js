// Re-takes the three phone screenshots of the India–EU guide shown on its case study (/projects/india-eu-trade/):
// images/projects/india-eu-trade/india-eu-trade-{1,2,3}.webp, 424×749, light theme, as a 360-pixel-wide phone.
//   1. the top of the guide with the status bar   2. the EU → India machinery card   3. the Lead Finder's results
// Run it after a change that alters what these show, then check their alt text and captions in _projects/india-eu-trade.md.
// Needs Playwright (preinstalled in Claude Code cloud sessions) and Python with Pillow (to save WebP).
// Usage: build the site, serve it (python3 -m http.server 4000 -d _site), then
//   node scripts/trade_screenshots.js http://localhost:4000
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const os = require("os"), fs = require("fs"), path = require("path");
const base = (process.argv[2] || "http://localhost:4000").replace(/\/$/, "");
const out = path.join(__dirname, "..", "images", "projects", "india-eu-trade");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "trade-shots-"));
const SHOTS = [
  { url: "/india-eu-trade/", at: null },
  { url: "/india-eu-trade/export-to-india/", at: '.tr-card[data-sector="machinery"]' },
  { url: "/india-eu-trade/?role=in-exporter&sector=textiles&need=buyer", at: '[data-step="need"]' },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 360, height: 636 }, deviceScaleFactor: 2, colorScheme: "light" });
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i];
    await page.goto(base + s.url, { waitUntil: "load" });
    if (s.at) {
      // Keep the site header and the "On this page" bar from covering the part being shown.
      await page.addStyleTag({ content: ".site-header, .tr-onpage { position: static !important; }" });
      await page.$eval(s.at, (el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 12));
    }
    await page.waitForTimeout(300);
    const png = path.join(tmp, `${i + 1}.png`);
    await page.screenshot({ path: png });
    const webp = path.join(out, `india-eu-trade-${i + 1}.webp`);
    execFileSync("python3", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').resize((424, 749), Image.LANCZOS).save(sys.argv[2], 'WEBP', quality=82, method=6)", png, webp]);
    console.log("Saved " + path.relative(process.cwd(), webp));
  }
  await browser.close();
})();
