# India–EU Trade Deal guide: how to keep it up to date

The guide lives at https://malavnaik.com/india-eu-trade/ (plus four pages for each type of visitor).
Every fact on those pages comes from five small files in `_data/india_eu_trade/`. You never edit the pages themselves.

| File | What it holds |
|---|---|
| `status.json` | Where the deal stands (the status bar and timeline), and the "In 30 seconds" summary |
| `sectors.json` | What changes for each sector: the duty today, in year 1 and at the end, when it's reached, and its limits. Also the steps to claim the lower duty (`claim`), what stays at 0% duty (`beyond`), and the links on every card for checking one product (`lookup`) |
| `sources.json` | Every place the Partner Finder points to, plus the visitor types and the "What do you need?" choices |
| `faq.json` | The questions and answers |
| `changes.json` | The public log of changed facts (see "When a published fact changes") |

Every record has a `source_url` (the official page the fact comes from) and a `verified_on` date (the day a person last confirmed the facts on that page).

## To edit a file on GitHub (no tools needed)

1. Go to the file on github.com, for example `_data/india_eu_trade/status.json`.
2. Click the pencil icon (**Edit this file**).
3. Change only the text between the quote marks `"…"`. Keep the commas and brackets as they are.
4. Click **Commit changes…**, write a short note (for example "Deal: Parliament approved"), and commit.
5. The site rebuilds in about 2 minutes. If you made a typo, the deploy stops before anything breaks, and the run log says which line is wrong (lines starting `ERROR`). The live site keeps the last good version.

## When the deal moves a step

Open `status.json` and find the step, for example `"id": "parliament"`:

1. Change `"state": "pending"` to `"state": "done"`.
2. Put the date in `"date"`, as `"2027-04-22"` (year-month-day).
3. Put the official page that announced it in `"source_url"`.
4. Set `"verified_on"` to today's date.
5. Log it in `changes.json` (see "When a published fact changes" below).

When the deal **takes effect** (step `"id": "applies"`), do the same, then in `sectors.json` change every `"status": "pending"` to `"status": "confirmed"`. The cards then say "In force" instead of "Negotiated · not in force", and the "Not in force yet" notice above them disappears. Ask Claude to update the "In 30 seconds" lines, the FAQ answer "Is it live yet?" and the disclaimer at the same time.

Official places to watch:
- European Commission, EU–India page: https://policy.trade.ec.europa.eu/eu-trade-relationships-country-and-region/countries-and-regions/india_en
- European Commission press corner: https://ec.europa.eu/commission/presscorner/
- India's Press Information Bureau (Ministry of Commerce): https://www.pib.gov.in/

## Add or remove a place in the Partner Finder

- **Remove:** in `sources.json`, delete the whole block from `{` to `},` for that place. Check the block before it still ends with `},` and the last block in the list ends with `}` (no comma).
- **Add:** copy an existing block and change every value:
  - `id`: a short unique name, lowercase, with hyphens (`my-source`).
  - `url`: the page visitors should open. `source_url`: the page where you checked the facts (can be the same).
  - `type`: who runs it: `gov` (government body), `council` (export council), `chamber`, `assoc` (industry association), `org` (fair organiser).
  - `sectors`: `all`, or sector ids from `sectors.json` (`textiles`, `leather`, `gems`, `marine`, `food`, `chemicals`, `pharma`, `machinery`, `auto`, `home`, `toys`). A place never shows for a sector that isn't here.
  - `for`: one block for each kind of visitor (or several that need the same), with:
    - `roles`: `in-exporter`, `in-importer`, `eu-buyer`, `eu-exporter`.
    - `needs`: what it really helps them with. Exporters can have `buyer`, `agent`, `distributor`, `fair`, `market`; importers and buyers `supplier`, `fair`, `market`.
    - `steps`: 1 to 4 short steps written for that visitor, using the names of the buttons and menus the site really has.
  - `cost`: `free` (only if the source itself says it's free), `browse` (free to look through), `membership`, `paid`, or `check` (price not published).
  - `access`: one plain sentence: what a visitor can do without paying or registering. Try it as a visitor first: some member directories only open for paying members.
  - `verified_on`: today's date. For a trade fair, `starts` and `ends` (`2027-01-12`) only if the fair's own site publishes the dates. Once `ends` has passed, the date stops showing by itself, and the next re-check of the partner places asks for the new dates.
- Only add official or well-established places, and only facts you read on their own site. The page links out; it never copies contact lists.
- Then update the number of sources in `_data/claims.yml` and `_projects/india-eu-trade.md` (the deploy says so if you forget).

**What the finder shows:** places made for the visitor's sector first, then ones not tied to a sector. If only one fits, it shows one. If none is made for that sector, it says so.

## The rule for duty figures

A final duty must never show without its timing (EU wine ends at 20% in India, but only in year 8, and starts at 75%). Every rate in `sectors.json` therefore needs:

- `full_from`: when the final duty is reached. `day one`, a year (`year 8`), or a range when the products in the group differ (`day one to year 11`).
- `phasing`: the same in words.
- `year1`: the duty in year 1, in words, whenever `full_from` is a later year.
- `path`: with it, the duty in every year from year 1 to the last step, exactly as the agreement (Annex 2-A) gives it: `[75, 67, 59, 51, 44, 36, 28, 20]`. The page draws the yearly steps from it. The last number is `after_pct`, and there must be one number for each year up to the year in `full_from`. `path_note` (optional) says which products the steps are for, when they differ.
- `limit`: the size of a quota or the price below which there's no cut. Required when `duty_after` mentions a quota.

The deploy stops if one is missing. Year 1 runs from the day the deal starts to apply to 31 December; every later step comes on 1 January. "In 8 equal steps" means 0% from year 8.

**Where to check a figure:** the agreement decides. The Commission's [text page](https://policy.trade.ec.europa.eu/eu-trade-relationships-country-and-region/countries-and-regions/india/eu-india-agreements/text-agreements_en) lists every chapter and both schedules. The same documents are easier to download from the Council: [main text](https://data.consilium.europa.eu/doc/document/ST-13088-2026-INIT/en/pdf), then ADD-1 to ADD-3 (Annex 2-A and the EU's schedule), ADD-4 and ADD-5 (India's schedule, and steel quotas at the end) and ADD-6 (origin rules). ADD-4 is 20 MB and its download often breaks: try again. On 23 Dec 2026 the Indo-French Chamber's explorer was compared with these: all 9,613 EU lines and all 11,950 Indian percentage rates that could be read matched.

When official figures disagree, add a line to `differs` in `status.json` with both sources instead of picking one.

## When the weekly issue appears

Every Friday a check runs (`.github/workflows/india-eu-trade-check.yml`). If something needs you, it opens one issue called **"India–EU trade guide: needs checking"**. The live site is fine meanwhile: the check never changes anything.

**Easiest:** paste the whole issue to Claude and say "Deal with these India–EU trade items". What each part means:

1. **An official page changed.** Read this first: it may be news. The line says what to look for. If a step moved, see "When the deal moves a step" above. Then copy the new `fingerprint` from the issue into that page's entry under `watch` in `status.json` and set its `verified_on` to today. If only wording changed, just do that last part.
2. **Broken data.** A field is missing or wrong. Fix the file and line it names.
3. **Dead links.** Open the link yourself. If the page moved, put the new address in the file. If the source is gone, remove that record (see above).
4. **Couldn't be read.** The page refused the robot or failed three times. Open it in your browser: if it loads, do nothing, and the line goes away by itself.
5. **Time for a person to look again.** Nothing is wrong. Open each record's `source_url`, confirm the facts, then set `verified_on` to today's date.

The issue updates itself each week and closes itself when everything passes. When something new turns up while it's open, it also adds a comment, so GitHub emails you. If the check itself breaks, a separate issue, **"India–EU trade guide: the weekly check failed"**, says so. To run it straight away: **Actions → India–EU trade guide check → Run workflow**.

**The pages it watches** are listed under `watch` in `status.json`: the Commission's Q&A, its India page (with its latest news), the agreement's text (also when a document is replaced), the main factsheet, the chapter memo and the steel page.

**What it can't see.** The Council's website, India's Press Information Bureau (PIB), Commerce Department and DGFT, and the gem council (GJEPC) refuse robots. Their refusals are only noted (`ROBOT_BLOCKERS` in `scripts/trade_check.py`), so news that appears only there isn't noticed. A person reads those pages when their facts come up in part 5. India's own approval would most likely be announced on [PIB](https://www.pib.gov.in/) first.

**How long facts stay trusted** (`recheck_days` in `status.json`): the deal's status 90 days, places and fairs 120, duties and rules for Indian goods 150, for EU goods 180. The numbers differ so the work comes in small batches. The issue asks 14 days before the page starts showing "May be out of date".

`verified_on` always means **a person confirmed the facts** that day. Never move it because a link opened.

## When a published fact changes

`changes.json` is the public log under "Sources & method" on the page. When a status step, a key number, a duty, a limit or an exclusion changes:

1. Add a line at the top of `"entries"`: today's date and one plain sentence saying what changed and why.
2. Set `"facts"` to the code the check gives you. Run `python3 scripts/trade_check.py`, or copy it from the failed deploy's log.

The site won't update until both are done, so no fact changes silently. New wording, a new source link or a new `verified_on` needs no line.

## Share images

The pictures that LinkedIn and messaging apps show for these pages are in `images/og/trade-*.png`: one overview and one per sector with a duty figure, all made from the data files. After changing a figure, ask Claude to run `python3 scripts/make_og_images.py` and commit the new pictures. You can also download any of them from GitHub and post them yourself.

## What was checked, and what was left out (17 and 23 Dec 2026)

Left out because their facts couldn't be checked from their own sites at the time: Indian Trade Portal (refuses automated visits), FIEO (its security certificate has expired, checked again 23 Dec), EEPC India (pages only load with JavaScript), Sports Goods EPC (security certificate didn't match its address), and the Lineapelle, IMTEX, AAHAR, Inhorgenta and Bharat Tex trade fair sites. Any of these can be added once checked by hand.

## Re-checked 23 Dec 2026 against the agreement itself

Every duty card was checked against the agreement's tariff schedules, not only the factsheets. What changed: wine, spirits, beer, cars, shoes and toys now show their year 1 duty and the year the final one is reached; plastics, chemicals, gems and seafood no longer say "from day one" for everything; the shrimp quota is described as a rule-of-origin quota (it isn't about the duty); five missing cards for EU goods going into India were added, and car parts; steel, the carbon border charge and anti-dumping duties are flagged; and the steps to claim the lower duty were added.

The Council's approval date (9 December 2026) comes from the Council's own press release, whose site refuses robots: its title and address were confirmed through a search engine, and the decision's text was read on the Council's document server.

The guide says the deal **starts to apply** (provisionally), the Commission's own words. It then enters fully into force later: two separate steps in `status.json` (`applies` and `in_force`).

## Tests, and how the numbers on the case study were measured

- **Every deploy** runs `node scripts/trade_finder_test.js`: all 240 Partner Finder choices (each visitor type × 12 sector choices × the needs that visitor is offered). Every place shown must be for that visitor and never made for another sector, and every place in the data must be reachable. If it fails, the deploy stops and the live site keeps its last good version.
- **Before publishing a design change**, run the browser test (it checks the real page for every choice, the Back button, the role pages, no-JavaScript and a 360-pixel phone): build the site, serve `_site`, then `node scripts/trade_finder_browser_test.js http://localhost:4000`.
- **Lighthouse** (version 13.9, mobile, live site, 18 Dec 2026): /india-eu-trade/ and /projects/india-eu-trade/ both scored 100 performance, 100 accessibility, 96 best practices, 100 SEO. The 4 best-practice points were lost only because the test machine couldn't reach the two analytics scripts (GoatCounter and Cloudflare). The case study shows these exact numbers; if you re-measure, update them in `_projects/india-eu-trade.md`. Re-measured after the second redesign (Lighthouse 12.8, mobile, live, 18 Dec 2026, two runs each): the guide 98–99, the case study 99–100, a role page 99 performance; 100 accessibility, 96 best practices (same reason), 100 SEO on all three. The case study now shows the guide's lower run, 98.
- **JavaScript size** on the case study is measured, not typed: `scripts/trade_check.py` (run in every deploy) writes the size of `assets/india-eu-trade.js` to `_data/trade_build.json` (not committed): `js_kb` as stored, and `js_gz_kb` about what visitors download (GitHub Pages sends it gzip-compressed; live on 18 Dec 2026: 10,804 bytes stored, 3,913 bytes sent). The Lighthouse figure on the case study is from the live guide (/india-eu-trade/).
- **Screenshots** on the case study (and the "Screens" tab on /work/) are real: after a design change, build and serve the site, run `node scripts/trade_screenshots.js http://localhost:4000`, then check the alt text and captions in `_projects/india-eu-trade.md` (`screenshots:` for phone, `case_shots:` for desktop).

## Design (second redesign, 18 Dec 2026)

The six pages (the guide, the four role pages and the case study) follow the site's shared design (light ivory or dark, `docs/redesign/DESIGN-SYSTEM.md`), with extra pieces switched on by `body_class: tr-page` and kept in one block of `assets/site.css`. Blue means the EU and amber means India, as on the map. Page order: navy hero with the corridor map and the agreement status card (every step in `status.json`, with its source; `statusbar.html`) → the key figures (`"figures"` in `status.json`, each labelled with what kind of number it is) → the four journeys (role pages: "Get ready") → duties by sector (a worked example, then one row per sector that opens; the yearly steps are drawn by `path.html`) → how to claim the lower duty, and what stays at 0% (`claim.html`) → Partner Finder (on phones one step at a time) → resources sorted by kind (`"group"` on each source, the kinds in `"groups"` in `sources.json`) → sources & method → questions → next steps. Phones show no map, and a shorter status, figures and journeys (the "phones: the short version" block in `site.css`). The map is drawn by `scripts/make_art.mjs` at each deploy (`assets/art/`). Section ids (`#journeys`, `#finder`, `#understand`, `#timeline`, `#sectors`, `#claim`, `#resources`, `#trust`, `#faq`) are linked from other pages and share links: keep them.
