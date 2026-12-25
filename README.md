# malavnaik.com

Source for **[malavnaik.com](https://malavnaik.com)**, the personal site and blog of Malav Naik, a Data & GenAI Engineer in Dublin, Ireland, working on data pipelines, GenAI and AI automation.

[![Home page of malavnaik.com](docs/screenshot.png)](https://malavnaik.com)

The site has:

- **[Work](https://malavnaik.com/work/)**: case studies covering the problem, the approach, measured results, the stack and the code.
- **[Writing](https://malavnaik.com/writing/)**: posts on data engineering, generative AI and trust & safety, grouped into series.
- **[About](https://malavnaik.com/about/)**, **[Résumé](https://malavnaik.com/resume/)** and **[Contact](https://malavnaik.com/contact/)**.

## Tech stack

| Area | What it uses |
|---|---|
| Site generator | [Jekyll](https://jekyllrb.com/), with layouts and includes written by hand and no theme |
| Hosting | Cloudflare (free static hosting), built and deployed by a GitHub Actions workflow ([`static.yml`](.github/workflows/static.yml)) |
| Domain | `malavnaik.com` with Cloudflare DNS and HTTPS |
| Front end | Semantic HTML, one main stylesheet with design tokens ([`assets/site.css`](assets/site.css)) plus a small one for each product, dark and light themes, and a small vanilla JavaScript file ([`assets/site.js`](assets/site.js)) |
| Interactive sandboxes | "Islands" that load only when they scroll into view ([`assets/islands/`](assets/islands)): a moderation threshold explorer, a keyword-vs-vector search comparison, and an in-browser SQL console (DuckDB-WASM in a Web Worker), together on [/labs/](labs/index.md) with shareable links |
| Bike map | Every Dublinbikes station drawn at its real position on a canvas in the home page's Dublin bikes section, over faint OpenStreetMap outlines of the Liffey, canals, coast and Phoenix Park, with a 48-hour replay, a text summary and a full-screen "Explore the live map" street map (also at `/#live-map`) ([`assets/islands/hero-map.js`](assets/islands/hero-map.js), [`assets/islands/sky.js`](assets/islands/sky.js), data from [`scripts/make_sky.py`](scripts/make_sky.py)); loads after first paint |
| Threshold field | The home page's 1,000 squares: move or drag the line and see what my moderation model catches, misses and gets wrong, from its published test results ([`assets/islands/field.js`](assets/islands/field.js), numbers worked out at each deploy by [`scripts/make_art.mjs`](scripts/make_art.mjs)) |
| Receipts | "How it was measured" under each of the home page's three results opens a card with its dataset, file and test, written from [`_data/claims.yml`](_data/claims.yml) ([`scripts/make_receipts.py`](scripts/make_receipts.py); the deploy fails if they drift apart) |
| Station map | The Dublin bikes project page shows every station on an OpenStreetMap street map (Leaflet, pinned copy in `assets/vendor/`), loaded only when a visitor reaches it, with the full list as a table |
| Work page | /work/: three flagships with a picture drawn from their own data, then supporting projects and apps ([`_includes/project-card.html`](_includes/project-card.html)) |
| Search | Ctrl+K or the header's Search button, over a build-time index ([`search.json`](search.json)) |
| SEO | `jekyll-seo-tag` (Open Graph and Twitter cards; `<title>` is written in `_layouts/default.html`), `sitemap.xml` (hand-written, dates from `scripts/lastmod.py`), `jekyll-feed` (RSS) |
| Structured data | schema.org JSON-LD for Person, WebSite, BlogPosting and BreadcrumbList ([`_includes/schema.html`](_includes/schema.html)) |
| AI and answer engines | [`llms.txt`](llms.txt), a [`robots.txt`](robots.txt) that welcomes search and AI crawlers, and an optional TL;DR and FAQ on each post |
| Indexing | IndexNow, so Bing and other engines learn about each new post as soon as it is published |
| Analytics | [GoatCounter](https://www.goatcounter.com/): privacy-friendly and cookie-free |

Every build also checks that each image has alt text. The deploy fails if one doesn't.

## How blog posts are published

Posts aren't written in this repo. They are published by a small bot that needs a human tap before anything goes public:

1. Every Monday the bot sends previews of the next posts to Telegram.
2. Each post goes out only after a ✅ tap. The bot commits it to `_posts/` here, then cross-posts it to DEV and LinkedIn with a canonical link back to this site.
3. It updates the [Automation Lab](https://malavnaik.com/projects/blog-automation-bot/) numbers on the home page and pings IndexNow.

You can read how it works on the [project page](https://malavnaik.com/projects/blog-automation-bot/). The code for both approval bots is in [telegram-approval-bots](https://github.com/malavnaik99/telegram-approval-bots).

## Run it locally

You need Ruby 3.x.

```bash
gem install jekyll jekyll-seo-tag jekyll-feed
jekyll serve
```

Then open <http://localhost:4000>. The live site is built with the same plugins.

## Add a YouTube video to a page

1. To add a video, paste its ID into `_data/videos.yml` next to the page name.
2. The ID is the 11 characters after `v=` in a YouTube link, or after `shorts/` for a Short.
3. Page names: `rent` (/rent/ and every county page), `rent_tax_credit`, `dublin_bikes`, `rsa` (the BREAK RSA game).
4. Commit the change; the video appears on the next deploy, privacy-enhanced and loaded only when scrolled to.
5. Leave the ID empty to show just the "Subscribe on YouTube" link (an ID that isn't 11 characters is ignored the same way).

## Share images (link previews)

Each project, and the Work, Labs and Dublin Bikes pages, has its own 1200×630 share image in `images/og/`, made from the project files. To make share images for a new project (or after changing a title, tagline or first number):

```bash
pip install pillow cairosvg pyyaml
python scripts/make_og_images.py
```

It prints an `image:` line for each page: add the new project's line to its `_projects/*.md` file, then commit the PNGs. (On a Mac, `cairosvg` also needs `brew install cairo`.)

## Repository layout

```
_layouts/       page, post, project and series layouts
_includes/      schema.org JSON-LD, author box, cards, Automation Lab
_posts/         blog posts (added by the publishing bot)
_projects/      project case studies (a Jekyll collection)
_data/          blog series and the Automation Lab numbers
work/, writing/ the Work and Writing index pages (old /projects/ and /blog/ redirect here)
labs/           the Labs page: all three sandboxes, each with a shareable link
blog/           tags and series hub pages
assets/         stylesheet, site JavaScript, sandbox islands and their data
images/         photos, project icons (icons/) and the share images (og-banner.png, og/)
employment-permits/  Irish employment permits since 2011 (data: scripts/permits_*.py, saved official files in data/permits/)
docs/           README assets (not published)
```

The content (posts, photos and project write-ups) is © Malav Naik. You may read the code to learn from it, but it isn't open source: see [LICENSE](LICENSE). Data from official and open sources keeps its own licence.
