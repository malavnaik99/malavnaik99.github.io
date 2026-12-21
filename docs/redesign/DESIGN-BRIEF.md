# Redesign: malavnaik.com home page + India–EU Trade guide

Status: **approved 21 Dec 2026 ("Approve and build") and built on branch `claude/stoic-tesla-4gxr07`**, not yet published.
Where section G asked a question, the recommended answer was used; see "Decisions taken" at the end.

- High-fidelity concepts (desktop 1440 and 1280, phone 390 and 375, plus the Lead Finder phone flow): the private design
  canvas "Malavnaik.com + India–EU Trade redesign concepts" on claude.ai.
- Artwork: `scripts/make_art.mjs` draws every chart and map from the site's own data files into `assets/art/`, at each deploy.
- `docs/` is excluded from the Jekyll build, so nothing in this folder is published.

---

## A. Audit of the current pages

Checked on 21 Dec 2026 against the live site (desktop 1440 px and phone 390 px screenshots) and the source in this repo.

### Home page (`index.md`, 202 lines; `assets/site.css` 194 KB, one file for the whole site)

Current order: live bike map hero + moderation demo panel → scrolling "Live signals" ticker → 4 proof numbers with
receipts → "Ask about my work" search → featured Dublin bikes card → 5 project tiles that open in place → toolkit tabs +
skills constellation → Surat-to-Dublin timeline with portrait → latest writing → footer.

What works and must be kept:
- Every number has a receipt (`_data/receipts.json`, `docs/METRIC_SOURCES.md`); pipeline status says "live" only when the
  last run finished in the past 60 minutes (`data-pipeline` badges).
- Real in-browser sandboxes (moderation threshold, DSA search, automation walk-through, SQL console on the project page).
- Live Dublin bikes map with 48-hour playback and "Explore the live map" dialog (`assets/islands/hero-map.js`, `sky.js`).
- Ask search over `search.json`; theme toggle; Gujarati translation; Ctrl-K search; résumé link.
- Identity text, titles and job wording come from `identity/identity.json` and `_data/journey.yml`.

Visual problems:
1. **Two heroes compete.** The bike map and the moderation demo both fight for the first screen; neither is explained
   quickly. A visitor's first impression is "busy dashboard", not "engineer who builds real things".
2. **Generic look.** Blue-violet gradient cards, glowing shadows, rounded tiles in four saturated colours: close to the
   template look the brief wants to leave behind. Nothing is recognisably "Malav".
3. **Motion without meaning.** The ticker scrolls constantly and repeats the proof strip right below it.
4. **Repetition.** The same four numbers appear in the ticker, the proof strip and the featured card.
5. **Project tiles hide the evidence.** Problem, solution and results are behind a click; the tiles show only a title.
6. **Big empty areas.** Sections use `content-visibility: auto`, which is good for speed but some tools (and full-page
   screenshots) see blank space until scrolled.

UX issues:
- The navigation has no "Contact"; email is only in the footer.
- The writing list is six identical cards; no lead article.
- Footer ends with a giant faded "MALAV NAIK" that adds height but no information.

Metric inconsistencies found (fix during the build, no new numbers):
- **Data tests:** the proof strip and featured card say **14** (typed by hand); the pipeline diagram says **15** (read
  from `_data/pipeline.json` at each deploy). The redesign reads the number from data everywhere.
- **Rent project name:** home says "Irish Rent Reality Check", the project page title is "Irish rents 2008–2025: a cleaned
  open dataset". Pick one name (approval item).
- **Automation project name:** "Automation Lab" on home, "Blog automation bot with a human check" on the project page.
- **SkillBot numbers:** the SkillBot project shows "48% skill match"; the 14 Dec posts report other numbers (a fine-tuned
  GPT-3.5 with a 2.3M-triple knowledge graph; a RAG chatbot at 87% recommendation accuracy). If these are different
  experiments, the project page should say which number belongs to which, so a recruiter doesn't read them as conflicting.
- **Role:** project files have no "role" field. The brief asks for a role on every project; the concepts show
  `[Confirm role wording]` instead of guessing.

### India–EU Trade guide (`india-eu-trade/index.html` → `_includes/trade/page.html`, 17 includes)

Current order: hero with EU↔India flow diagram + status bar → on-page tabs → four journeys (4 equal columns) → Lead
Finder (3 steps, chips) + full lists of 27 sources → timeline + 4 key figures + "30 seconds" summary → duty cards by
sector (19 cards, filters) → how it's checked → FAQ → "Ready to look for partners?" → disclaimer + author box.

What works and must be kept:
- Every fact lives in `_data/india_eu_trade/*.json` with `source_url` and `verified_on`; monthly check
  (`scripts/trade_check.py`) reports changes as a GitHub Issue.
- Lead Finder ranking (`trRank`/`trPick` in `assets/india-eu-trade.js`) is tested for all 336 choices on every deploy
  (`scripts/trade_finder_test.js`), choices live in the address (`?role=&sector=&need=`), share/PDF, no sign-up, works
  without JavaScript (full lists).
- Four role pages (`/india-eu-trade/export-to-india/` etc.) reuse the same include with `trade_role:`.
- Section ids `#journeys #finder #understand #timeline #sectors #trust #faq` are linked from elsewhere.
- Case study at `/projects/india-eu-trade/`; Lighthouse 98–100.

Visual problems:
1. The page looks like a long article with the site's personal header on top; it doesn't feel like a product.
2. The hero diagram (circles with icons) reads as clip-art, not as geography or trade.
3. Agreement status appears twice (status bar and timeline) at different sizes.
4. 19 near-identical duty cards make comparison hard; you can't see "which sector gains most" at a glance.
5. On phones the page is **17,700 px** tall; the Lead Finder's three steps are all open at once (the sector step alone
   is a wall of 12 chips), so the result is far below the fold.

UX issues:
- Results don't say who runs each place or whether it is official; `sources.json` has no `operator` or `official` field.
- The 27 sources are in two long lists (partner discovery 16, trade fairs 11) with no grouping by type or country.
- "Duties by sector" has no one-screen overview.

---

## B. Design system

Two products, one set of rules: same grid, spacing, mono label style and chart rules; different type and colour.

### Colour tokens

malavnaik.com

| Token | Hex | Use | Contrast on ivory |
|---|---|---|---|
| `--ivory` | #F1EEE7 | page background | – |
| `--ink` | #171A20 | text, dark showcase sections | 15.0:1 |
| `--cobalt` | #315BEA | links, primary button, one highlight per figure | 4.75:1 (pass) |
| `--stone` | #B7A58B | decoration and dots only | 2.07:1 (never text) |
| `--grey-line` | #77736D | lines only | 4.07:1 (**fails** for text) |
| `--grey-text` | #5F5B55 | secondary text (replaces the brief's #77736D for text) | 5.82:1 |
| `--paper-2` | #EAE6DC | alternate section band | – |

India–EU Trade

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--navy` | #142238 | header, hero, Lead Finder band | ivory on navy 14.2:1 |
| `--ivory` | #F4F1EA | page background | – |
| `--amber` | #B88B50 | buttons, pending states, India on the map | 2.72:1 on ivory (**fails** for text), 5.2:1 on navy |
| `--amber-text` | #8A6430 | amber text on ivory | 4.72:1 |
| `--slate` | #526174 | secondary text | 5.61:1 |
| `--charcoal` | #202630 | body text | – |
| `--verified` | #2F6B4F | done / official / negotiated rate | 5.58:1 |

Decision: two of the brief's colours (grey #77736D, amber #B88B50) fail the 4.5:1 text contrast rule, so each gets a
darker text version. Pending states are dashed as well as amber, so they don't depend on colour alone.

### Typography

| Role | malavnaik.com | India–EU Trade |
|---|---|---|
| Headlines | **Instrument Serif** 400 (italic for one emphasised word) | **Newsreader** 400/500 |
| Body + interface | **Inter** (already self-hosted) | Inter |
| Labels, data, metadata | **JetBrains Mono** (already self-hosted) | JetBrains Mono |

Decisions: Instrument Serif is the most distinctive of the three options and reads as "editorial" at large sizes;
DM Serif Display was rejected as too heavy, Newsreader is kept for the trade product because its text sizes read like an
institutional report. JetBrains Mono replaces the brief's IBM Plex Mono because it is already self-hosted and used by
the games and sandboxes: one less font file to load and maintain. Inter Tight and Source Serif 4 would be retired.
All fonts would be self-hosted woff2 (no Google Fonts request, no cookie issue).

Scale (desktop / phone): display 92–104 / 54 px; H2 56–72 / 36–46 px; project title 44–52 / 34–36 px; body 17 / 16 px;
mono labels 11–12 px uppercase with 0.06–0.08em tracking; never below 11 px.

### Grid and spacing

- Desktop: 12 columns, 24 px gutters, 64 px side margins, 1280 px max content width. Phone: 1 column, 20 px margins.
- Spacing steps (px): 4, 8, 12, 16, 24, 32, 40, 56, 72, 96, 120. Section padding 96–120 desktop, 40–56 phone.
- Asymmetric splits are 7/5 or 5/7 (never 6/6 for project rows), so mirrored rows alternate visually.

### Component rules

- **Buttons:** square corners, 48 px tall (52 on phone), one primary per area.
- **Rules instead of cards:** sections are separated by 1–2 px rules and full-width bands, not floating rounded boxes.
- **Figures:** every chart or map is a numbered "Fig." with a caption that states source and date.
- **Evidence ledger:** numbers in serif, label in mono, "how measured" link to the existing receipt.
- **Status:** done = solid green line + ✓; pending = dashed amber; "You are here" tag at the current step.
- **Chips:** 44 px minimum (48–56 on phone), pressed state is filled navy, plus `aria-pressed`.

### Responsive behaviour

- Navigation collapses to wordmark + Résumé (home) or Lead Finder (trade) + Menu button.
- Every chart has its own phone drawing at 360 px wide (labels ≥11 px), not a shrunk desktop chart.
- Tables become stacked lists on phones (sector overview).
- Lead Finder on phones shows one step at a time with a fixed bottom button; results are a short list, each opening a
  detail view with steps and the official link.
- Motion: none by default. Allowed: hover underline, 150 ms chip/press transitions, a single fade when Lead Finder
  results appear; all switched off under `prefers-reduced-motion`. The ticker and the floating hero animation go.

---

## C and D. Desktop and phone concepts

On the canvas, two pages:

| Page | Artboards |
|---|---|
| malavnaik.com | Home · desktop 1440, desktop 1280, phone 390, phone 375 |
| India–EU Trade | Trade · desktop 1440, desktop 1280, phone 390, phone 375, Lead Finder · phone states (4 screens) |

Home, top to bottom: header → hero with Fig. 1 "The Engineering Signal" → evidence ledger (0.957 · 84% · 15 · €0) →
Selected work: (1) large dark showcase for Dublin bikes, (2) mirrored 7/5 rows for moderation and DSA search, (3) compact
editorial list for SkillBot, Automation Lab, Rent, India–EU, with the rent chart as Fig. 5 → "How I build" six-step
diagram → experience + portrait → writing (lead article + list) with a dark Labs panel → contact.

Trade, top to bottom: disclaimer strip → product header (Lead Finder button) → navy hero with the corridor map →
agreement status timeline with a source on every step → four key figures with their "kind" → four journeys in an
asymmetric layout → Lead Finder with progress rail and a real sample result → duty comparison chart → sector overview
table → resources sorted by type (fairs by city) → sources & method → closing call to action.

Headline decisions (each is an approval item):
- Home: **"I turn raw data into systems that prove they work."** It keeps the brief's "from raw data" idea and the
  current page's "prove they work", which is the site's strongest promise. "Intelligent systems" was rejected as vague.
- Trade: **"Understand the agreement. Find where to start."** The brief's "Discover the opportunities" was changed
  because the Lead Finder points to places to look, not to opportunities or leads.

---

## E. Graphic asset inventory

All SVG, generated by `docs/redesign/art/make_art.mjs` (Node; d3-geo, topojson-client and world-atlas installed in a
scratch folder, nothing added to the repo). Each has a phone version (`-m`).

| Asset | Page / place | Purpose | What it shows | Format | Data | How made | Complexity |
|---|---|---|---|---|---|---|---|
| `signal` / `signal-m` | Home hero, Fig. 1 | Identity image: data becomes a system | 113 real station positions → validation line → ranked grid, one station traced in cobalt | Inline SVG | `_data/sky.json` | script | Low |
| `dublinbikes` / `-m` | Home, project 01 | Project art | Station map with Liffey, canals, coast; "SAVED SNAPSHOT · NOT LIVE" stamp | Inline SVG | `_data/sky.json`, `assets/data/dublin-outlines.json` (© OSM) | script | Low |
| `moderation` / `-m` | Home, project 02 | Evaluation, not prediction | Precision, recall, share flagged vs threshold; review threshold marked | Inline SVG | `assets/data/moderation-sweep.json` | script | Low |
| `dsa` | Home, project 03 (desktop) | Search & structure | 93-article strip, top 3 for a real test question | Inline SVG | `assets/data/dsa-examples.json` | script | Low |
| DSA result card | Home, project 03 (phone) | Same, readable on a phone | Question + 3 articles | HTML | same | markup | Low |
| `rent-m` | Home, Fig. 5 | Editorial chart | Rent as % of take-home pay, 26 counties | Inline SVG | `_data/rent_summary.json` | script | Low |
| "How I build" diagram | Home | Engineering method | 6 steps with real examples | HTML/CSS | project facts | markup | Low |
| Portrait | Home, about | Human element | Existing approved photo | JPG → WebP | `images/malav-naik-portrait.jpg` | existing | None |
| `corridor` / `-m` | Trade hero | Geography and identity | Real borders; EU-27 and India shaded; Brussels–New Delhi line labelled "not a shipping route" | Inline SVG | Natural Earth 1:110m (world-atlas) | script | Medium |
| Status timeline | Trade | Agreement status | 6 milestones, done/pending, source per step | HTML/CSS | `status.json` milestones | Liquid | Low |
| `tariffs` / `-m` | Trade, duties | Today vs negotiated | Dot chart for every product group with a published figure | Inline SVG | `sectors.json` cards | script (or Liquid) | Medium |
| Sector overview | Trade | Sector matrix | Rate + timing both ways, sector-specific sources, fairs | HTML table / list | `sectors.json`, `sources.json` | Liquid | Low |
| Lead Finder states | Trade | Priority interaction | Steps, progress, result list, detail view | HTML/CSS + existing JS | `sources.json` + `trPick` | existing JS | Medium |

Not made, on purpose: SkillBot and Automation Lab artwork (the compact list is enough; a flow diagram can be added later
from the case studies), stock photos, AI-generated images, globes, invented routes.

Known artwork limits: Natural Earth 1:110m leaves out Malta; the bike art uses the saved 26 Oct 2026 snapshot and says so.

---

## F. Implementation plan

Principle: keep Jekyll, the URLs, the data files, the tests and every working feature; change templates and CSS.

Files likely to change:
- `index.md` (new section order; sandboxes kept inside the project rows or moved to the project pages: approval item).
- `_layouts/default.html` (header/nav per product via a front-matter flag; trade pages get their own header).
- `assets/site.css`: add a `/* redesign */` layer of tokens (`--ivory`, `--cobalt`…) and components; trade styles stay
  scoped under `.tr-page`. Old ticker/tiles/gradient rules deleted once unused.
- New includes: `_includes/home/ledger.html`, `work-feature.html`, `work-split.html`, `work-list.html`, `method.html`,
  `fig.html` (inline SVG + caption); `_includes/trade/` edits: `page.html`, `statusbar.html` + `timeline.html` merged,
  `finder.html` (progress rail, one step at a time on phones), new `matrix.html`, `resources.html`.
- `assets/india-eu-trade.js`: phone step-by-step behaviour only; `trRank`/`trPick` untouched.
- `_data/india_eu_trade/sources.json`: optional new `operator`, `official` fields (each checked on the web first).
- Fonts: add Instrument Serif and Newsreader woff2 to `assets/fonts/` with their OFL licences; retire Inter Tight and
  Source Serif 4.
- Artwork: run `make_art.mjs` in the deploy (or commit its SVG output and re-run monthly with the trade check).

Order of work (each step its own commit and preview):
1. Tokens + fonts, nothing visible changes.
2. Home hero + ledger, with the "14 vs 15" fix.
3. Selected work (three layouts) + artwork.
4. Method, about, writing, contact; remove ticker.
5. Trade header, hero + map, merged status component.
6. Lead Finder layout and phone steps; run `trade_finder_test.js` and the browser test.
7. Duty chart, sector overview, resources, sources & method.
8. Role pages and case study checked; Lighthouse, accessibility and broken-link run; screenshots at 4 widths.

Risks:
- **Live-site breakage:** large CSS change. Mitigation: branch + local build + screenshot comparison before asking to
  publish.
- **Lead Finder regressions:** ranking code is not touched; the 336-choice test and browser test must pass.
- **Performance:** inline SVGs add ~40–55 KB (uncompressed) each for the station and map art; mitigated by gzip, the
  110m map, and loading below-the-fold figures as `<img>` SVG files. Target: keep Lighthouse ≥ 98.
- **Theme:** the site is dark by default today. The concept is light (ivory). Dark mode can stay as an option, but every
  new component would need a dark version: roughly 30% more CSS work (approval item).
- **Search engines:** headings and titles change; `<title>`, description and identity text stay exactly as in
  `identity/identity.json`, URLs don't change.

Testing: existing deploy checks (`check_identity.py`, trade tests, site health), plus Playwright screenshots at 1440,
1280, 390 and 375 with an overflow check, keyboard-only pass through nav and Lead Finder, contrast check of every
token pair, Lighthouse on home, guide and one role page.

Maintenance: no new services, no framework, no new runtime dependency. Charts redraw from the same data files the site
already updates. `MAINTENANCE.md` would gain a "Redesign: if a chart looks wrong" entry (re-run `make_art.mjs`).

---

## G. Decisions that need your approval

1. **Go ahead with the two directions** shown on the canvas (ivory editorial home; navy trade product)?
2. **Home headline:** "I turn raw data into systems that prove they work." (or keep today's, or the brief's options).
3. **Trade headline:** "Understand the agreement. Find where to start."
4. **Light by default:** make ivory the default and drop dark mode, or keep dark mode as an option (more work)?
5. **Navigation:** Work · Labs · Writing · Ireland Guides · About + Résumé. This keeps "Ireland Guides" (a main
   traffic source) instead of the brief's separate "Experiments" and "Contact" items; Labs = experiments, contact is the
   email in the hero and footer. OK?
6. **Remove** the scrolling ticker, the "Ask about my work" search box, the toolkit tabs + constellation and the giant
   footer name from the home page? (Ask search could move to the header search; toolkit to About.)
7. **Live bike map:** the hero no longer shows the live map; the live badge and the "Explore the live map" link move to
   the Dublin bikes project section. OK?
8. **Project names:** one name each for the rent project and the automation project.
9. **Role wording** for each project (e.g. "Designed, built and run by me"), which the site doesn't state today.
10. **New source fields:** add "Run by" and "Official / independent" to each of the 27 trade sources (each checked on
    the web; anything that can't be checked stays "not stated").
11. **Fonts:** add Instrument Serif and Newsreader (self-hosted, free licence), retire Inter Tight and Source Serif 4.
12. **Sandboxes:** keep the in-page demos on the home page (inside project sections) or move them to Labs and project
    pages only (lighter home page, recommended)?

### Decisions taken when building (21 Dec 2026)

1. Both directions built as designed.
2. Home headline: "I turn raw data into systems that prove they work."
3. Trade headline: kept each page's own `h1` (the SEO titles were tuned in Dec 2026); the hero buttons now lead with the Lead Finder.
4. Light only on the redesigned pages (`theme: light` in front matter hides the theme button); every other page keeps dark/light.
5. Navigation unchanged (Work · Labs · Writing · Ireland Guides · About + Résumé); the trade pages add their own on-page bar with a Lead Finder button.
6. Removed from the home page: ticker, Ask box (search stays in the header, Ctrl+K), toolkit tabs and constellation (the tools are listed under Experience, `/#toolkit` still works), giant footer name.
7. The live bike map moved into the Dublin bikes section; `/#live-map` still opens it.
8. Project names: kept as they are (not changed without Malav's say).
9. Role wording: **not added**; the site states no role per project and nothing was invented. Still open.
10. "Run by" and "Official / independent" for the 27 trade sources: **not added**; each needs checking on the web first. Still open. Sources got a `group` field instead (what kind of place it is).
11. Fonts: Instrument Serif and Newsreader added; Source Serif 4 retired. Inter Tight stays (the rest of the site uses it).
12. Demos moved off the home page; they stay in Labs, linked from each project.

## Jan 2027: one design system for the whole site, with dark and light themes

At Malav's request the home page became the single design reference for every page (his "Approve plan" on the unification
plan). What changed:
- Tokens at the top of `assets/site.css`: light = the home page (ivory #F1EEE7, ink #171A20, cobalt #2A4FD6, stone for
  decoration, ink bands `--band`); dark = the same design at night (#121418, charcoal #1B1E24, text #F2F1EC, grey #A3A6AE,
  cobalt #7C97FF, bands #0A0B0D). The light cobalt moved from #315BEA to #2A4FD6 so links pass 4.5:1 on tinted tags and the
  paper band too. Every text pair was checked; an automated scan of 31 pages × 2 themes × 4 widths found no failures.
- One theme controller: the head script in `_layouts/default.html` (saved choice, else system setting; runs before the
  stylesheet, so no flash) and the button in `assets/site.js` (toggle with aria-pressed, follows a system change while no
  choice is saved, 150 ms fade only without reduced motion). The `theme: light` front-matter lock was removed.
- Every page: Instrument Serif h1–h3 and big numbers, mono labels, square outlined buttons, cobalt focus ring, the ink
  contact footer; no rounded corners or decorative shadows outside the exceptions below. The trade guide and Cost Rental
  use the shared tokens (India keeps amber; Cost Rental keeps its urgency colours, with a dark version).
- Exceptions kept on purpose: the BREAK RSA game screen, Free Parking's road-sign colours and dusk sun panel, white map
  pop-ups, the résumé's print layout.
- Charts from `scripts/make_art.mjs` have light and dark versions (`_includes/art.html` shows the matching one).
- Inter Tight and Newsreader are no longer loaded (Inter Tight remains only for `scripts/make_og_images.py`).
