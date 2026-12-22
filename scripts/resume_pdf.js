// Re-prints the résumé PDF (resume/malav-naik-resume.pdf) from the /resume/ page. Run it after any change to a job, project or skill.
//   build the site, then: node scripts/resume_pdf.js _site        (needs Playwright + Chromium)
// The built files are served to the browser as https://malavnaik.com, so every link in the PDF is a real address.
// (Printing from a local address put "localhost" links in the PDF until Dec 2026.)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const site = path.resolve(process.argv[2] || "_site"), out = path.join(__dirname, "..", "resume", "malav-naik-resume.pdf");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ colorScheme: "light" });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://malavnaik.com") return route.abort();
    const file = path.join(site, url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname);
    return fs.existsSync(file) ? route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("https://malavnaik.com/resume/");
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, tagged: true });
  await browser.close();
  const links = [...pdf.toString("latin1").matchAll(/\/URI \(([^)]*)\)/g)].map((m) => m[1]);
  const bad = links.filter((l) => !/^(https:\/\/|mailto:)/.test(l));
  if (!links.length || bad.length) throw new Error("Not saved. Links that aren't real addresses: " + (bad.join(", ") || "no links found"));
  fs.writeFileSync(out, pdf);
  require("child_process").execFileSync("python3", [path.join(__dirname, "resume_check.py"), site, "--save"], { stdio: "inherit" });
  console.log(`Saved ${path.relative(process.cwd(), out)}: ${links.length} links, all real addresses.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
