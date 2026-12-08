# Ireland Living Intelligence: research and feasibility report

Prepared 2026-12-07, before building started, and approved by Malav. Corrections found while building are in §0.

**Your decisions (from the questions):**
- Every new Cost Rental scheme is approved by you before it goes public.
- The Free Parking map gets built now, in this round. I recommended a smaller pilot; the guardrails in §11 keep the bigger version safe.
- Alerts go out through Telegram and RSS (a second messaging channel was dropped: §0).

**One rule conflict:** CLAUDE.md says "never post on my behalf", but you asked for automatic Telegram posts. I'm following your request. The bot posts only to a channel you create, and you create every account yourself.

---

## 0. Corrections found while building (7 Dec 2026)

This is the feasibility report as approved, kept for the record. Where building showed something different, the
correction is listed here; the sections below are unchanged.

- **The national listing site exists.** It is newstarterhomes.ie (no "www"), run by the Housing Agency for the Department
  of Housing; affordablehomes.ie redirects to it. Its disclaimer says to confirm with the Housing Agency before relying on
  it. It is now the main page watched.
- **The watcher opens an issue, not a draft pull request.** Reading facts out of a page automatically isn't reliable
  enough; a person writes each scheme from the official page instead (with Claude's help).
  **Changed on 8 Dec 2026 (Malav's choice):** schemes on the national listing (newstarterhomes.ie/rent/) are now
  published automatically. Its pages share one layout, and the robot cross-checks each page against itself (cheapest
  rent = "Starting From", sizes = "Bedrooms", homes = "Availability") and publishes nothing it can't read cleanly; the
  other sources still open an issue. Tested on all six schemes open that day: every fact matched the hand-made files.
- **The alerts log lives at `docs/ireland-living/alerts-log.json`** (not published), not `data/cost-rental/`.
- **Rents can include cents** (e.g. €1,346.59) and **some schemes publish no closing date**; both are handled.
- **Some landlords' sites refuse automated visits** (Tuath, monaghan.ie answer 403). Their schemes are taken from
  newstarterhomes.ie and listed as "checked by hand".
- **Waterfall Heights (Cork):** the 3-bed rent needs more income at the 35% test than the €59,000 limit allows. The page
  says so.
- **The Crossings (LDA):** the LDA rounds the 1-bed income figure to €47,314; this site rounds up to €47,315 (the first
  euro that passes the test). The page explains it.
- **Map pictures:** CARTO now requires an API key for its map tiles (reported widely from autumn 2026), so the parking map
  uses OpenStreetMap's own tile server like the existing bike map, loaded only when a visitor taps "Show these on a map".
- **Alerts: Telegram and RSS only.** The second messaging channel was dropped from this round. Each alert can also
  open an issue with its text, to paste into any channel posted by hand (`paste_drafts` in `_data/cost_rental.yml`, off).
- **Parking scope this round:** OpenStreetMap car parks for the whole Republic plus official accessible bays from the four
  Dublin councils and Galway City. **Not built:** EV chargers (the ESB dataset was last updated Dec 2024), "free outside
  charging hours" (needs each council's bye-law hours checked by a person), Park & Ride typed in by hand (OpenStreetMap's
  Park & Ride car parks are shown instead).
- **Dublin City Council's accessible-bays file** is in Windows text encoding, and its file name says 2021; the map shows
  the data.gov.ie record date, not a claim that the bays were surveyed recently.

## 1. Context

You want two free public-service products on malavnaik.com: Cost Rental homes and free parking. They should earn search traffic, build trust in your brand and run at €0 a month with almost no upkeep.

This report covers four things:
- what the site already has;
- what competitors and official sources really offer;
- what is legally and technically safe;
- what to build first.

**How sure each fact is:**
- Every fact is tagged **[V]** (verified on the official page), **[S]** (seen in the official page's search-engine listing, but not opened) or **UNVERIFIED**.
- This cloud workspace's network blocks most Irish government sites, so most facts are [S].
- Step M0 (§12) re-checks all of them from GitHub's servers, which can reach those sites, before anything goes live.

## 2. The existing website: what we reuse

**What it runs on:**
- Plain Jekyll, built by GitHub Actions (`.github/workflows/static.yml`), hosted on GitHub Pages, with Cloudflare in front.
- No server, database or paid service. The only secret it uses is the built-in GitHub token.

**Already built, and reusable:**

| Need | Existing piece to reuse |
|---|---|
| Safe data refresh | `scripts/rent_build.py`: `check()`/`CheckFailed`, a "row count may not shrink" guard, writes only when something changed, swaps files in whole (no half-written files), `--self-test` |
| Failure → GitHub Issue (opens, updates, auto-closes) | `scripts/site_health.py` `gh()`, `open_health_issues()`, `issue_body()`; the issue block in `rent-refresh.yml` |
| Spotting when a web page changes | `scripts/stamps_check.py` `fetch()`, `main_text()`, `fingerprint()` (ignores dates), hashed snapshots, diff shown in the issue |
| Official figures with a quote and date | `_data/ireland_rates.json`: each value carries its URL, an exact quote and a `checked` date; a yearly re-check issue |
| A tested pure calculator | `assets/rent-credit.js` plus `node … --test` run in the deploy |
| Gated launch (hidden from Google until reviewed) | `_includes/stamps-live.html`, `needs_review` in `ireland-guides/index.md` |
| Maps | Leaflet 1.9.4 pinned in `assets/vendor/leaflet-1.9.4/`, loaded only when needed by `assets/islands/sky.js` (with a table fallback) |
| OpenStreetMap download from GitHub Actions | `scripts/make_sky.py` Overpass query (OpenStreetMap's public data API) with retries across servers |
| Rent comparison data | `data/rent/rents.json`: CSO/RTB average rents for 437 places, refreshed weekly |
| SEO and structured data | `_includes/schema.html`: `web_app:`, `dataset:`, `faq:` and breadcrumbs; hand-built `sitemap.xml`; `llms.txt`; `search.json` |
| Design | `assets/site.css` colour tokens, light/dark themes, self-hosted fonts, interactive widgets (`data-island`) that load as they scroll into view |
| Privacy | GoatCounter analytics, which uses no cookies, so no cookie banner is needed |

**Gaps found:**
- No privacy page.
- No service worker.
- No checks run on pull requests.
- The bike map uses `tile.openstreetmap.org` directly. That's an existing risk under OpenStreetMap's tile policy.
- MAINTENANCE.md:115 lists an out-of-date menu.

**Traps the new products must avoid** (found in the audit):
1. **Never put pages under `/rent/`.** `schema.html:81` gives such pages the rent data's dates, and `rent_build.py` rewrites that folder.
2. **No 6th menu item.** New sections go under "Ireland Guides". Add the section names to the list at `_layouts/default.html:43`.
3. **Site health checks every sitemap page.** Keep generated pages to a sensible number, and leave links on closed schemes out of the broken-link check.
4. **Two automatic checks would never run.** The alt-text check scans every built file and the employer-name scan covers `data/`. Neither would see raw scraped HTML, because we never store it: we store facts only.
5. **Bot pushes must not collide or go missing.** Every bot push uses `git pull --rebase`. A deploy is started with `gh workflow run static.yml`, because pushes made with GitHub's token don't start one.
6. **`scripts/`, `data/` and `identity/` are public.** No subscriber data or secrets ever go there. Test fixtures go in an excluded `tests/` folder.

## 3. Competitors (verified as active unless marked)

### Cost Rental

| Competitor | What it offers | Alerts | Price | Weakness |
|---|---|---|---|---|
| **Cost Rental Radar** (costrentalradar.ie) [S] | Claims 230 cost rental and 163 affordable-purchase schemes; county and provider pages; income check; checks sources every 15 minutes | Email within 15 minutes, plus reminders before closing | **€15 for 12 months of alerts** | Charges for alerts. One result showed a closed scheme still listed as open (UNVERIFIED) |
| **Cost Rental Watch** (costrentalwatch.ie) [S] | Open-now list, scheme pages and guides; checks lda.ie and newstarterhomes.ie every 30 minutes | Email by county | Says free, but one page mentions a €2.99/month "Plus" plan (conflicting) | Watches only 2 sources |
| **New Starter Homes** (newstarterhomes.ie/rent) [S] | **Official** Housing Agency listings, brochures, open/closed status | None | Free | No alerts, no eligibility help |
| costrentalhub (GitHub) [V] | Hobby scraper of 7 providers; messaging alerts through an unofficial service | — | — | Private use, site down |
| "Monitoring Buddy" | **Not found** | — | — | UNVERIFIED |

### Parking

| Competitor | Status |
|---|---|
| ParkInDublin.ie, ParkGlas, Sloto, FreeParkMap | **Not found** (UNVERIFIED that they exist) |
| **Parksy** (parksy.com/free/ie) [S] | Free-parking pages for Irish towns built for Google, which steer people to paid private spaces. Contains errors (it puts Kilmainham in Meath). **Closest competitor.** |
| Parkopedia [S] | App Store listing says it is **unsupported from 1 July 2026**. Its "free" listings were reported as wrong. |
| Parking Tag/Payzone, APCOA, ParkMagic | Only for paying for paid parking |
| Parking Space Finder | Generic European app built on OpenStreetMap |
| Google Maps | Shows how hard parking is, not where it's free |

## 4. Market gaps: where we can genuinely win

**Cost Rental:**
1. **Free alerts.** Radar charges €15. Applications are decided by an **independently verifiable lottery, not first-come** [S: DCC, LDA, Oaklee], so being alerted in 15 minutes rather than a few hours makes no difference to your chances. We can honestly say **"free, and fast enough"**. Deadline reminders still matter, and ours are free too.
2. **The real eligibility question.** The rules use **net** household income (after tax, USC, PRSI and pension contributions), the €66k/€59k cap and the "rent ≤ 35% of net income" test, which varies by scheme. Our checker:
   - turns gross pay into an estimated net;
   - checks the cap;
   - shows, for each open scheme, whether your income falls inside its band. The LDA publishes bands, e.g. Horgan's Quay 1-bed €47,829–€59,000 [S].
   - Nobody combines these.
3. **Cost Rental vs private rent next to each other.** We already have CSO/RTB rents for 437 places, so each scheme page can show the monthly and yearly saving against the local average rent.
4. **Trust signals.** Each record links to its official source, with a "verified on" date and status history. Every scheme is checked by you before it's published.
5. **A Telegram channel.** No competitor offers one.

**Parking:**
- No source maps *free* parking in Ireland from official data.
- Parksy is weak and Parkopedia is leaving the market.
- The gap is real. The difficulty is data accuracy (§5, §11).

## 5. Data sources

### Cost Rental

| Source | What it publishes | Feed/API | Plan |
|---|---|---|---|
| newstarterhomes.ie/rent (Housing Agency, a public body) [S] | National official listings | None found | **Main source to watch.** Ask for written permission (draft email in M0) |
| LDA (lda.ie/homes/lda-cost-rental) [S] | Scheme and phase pages, income bands, PDFs | None | Watch for changes. Footer says "All Rights Reserved"; its State Lands Database terms ban automated extraction, but only for that database |
| Tuath, Clúid, Respond, Circle, Oaklee [S] | HTML scheme pages and application portals | None | Watch for changes only. These are private charities, so public-data reuse rules don't cover them. Use facts plus a link only |
| Councils: DCC, DLR, Fingal, SDCC, Cork Co/City [S] | Pages and news posts | None | Watch for changes only |
| Eligibility rules: gov.ie service 32911; S.I. 755/2021 as amended by S.I. 374/2023; S.I. 306/2025 (allocation plans); Citizens Information [S] | €66,000 (Dublin City, DLR, Fingal, SDCC) / €59,000 elsewhere, since 1 Aug 2023. A review was announced in 2025; **no change found** | — | Store in `ireland_rates.json` with quotes. The bot opens a yearly issue and one at each Budget to re-check |
| CSO PxStat RIQ02 / RIH02 (CC BY 4.0) [S] | Private rents | API, already used | Reuse `data/rent/rents.json` |

**Unresolved (checked in M0):**
- robots.txt and terms of use for every provider;
- the S.I. text itself (to confirm the 35% rule's legal basis and whether household size changes the limit; none found);
- how long application windows usually stay open.

### Parking

All the council datasets are licensed CC BY 4.0 / cc-by: free to reuse with credit [S].

| Dataset | Coverage | Use |
|---|---|---|
| DCC Parking meters, tariffs and zones (GeoJSON/CSV, metadata 2025-06) | Dublin City | Paid zones, so we can show when they're free: outside charging hours, once the bye-law rules are reviewed |
| DCC accessible bays (2025-10, 501 bays) | Dublin City | Accessible-parking layer, with the publisher's warning shown |
| Fingal pay-and-display meters and residential permit zones (2025-02) | Fingal | Paid and permit areas |
| SDCC meters (2026-05) | South Dublin | Paid areas |
| Galway City car parks (2025-10) | Galway City | Car parks (cost fields to check) |
| ESB EV public charging (quarterly, whole island) | National | EV layer |
| DCC live multistorey availability XML | Dublin | **Excluded.** Possibly stale; we make no real-time claims |
| NTA Park & Ride | National | No dataset. Typed in by hand from NTA pages, each with source URL and date |
| **OpenStreetMap** `amenity=parking` (ODbL) | National | "Community-reported free" layer (rules in §11). How complete it is in Ireland: UNVERIFIED, measured in M0 |

**Rules on when parking is free:**
- Each council sets its own bye-laws, and **there is no national source**.
- DCC's own pages disagree on charging hours, the White zone price (€1.80 vs €1.40) and which public holidays are free [S].
- So council free-time rules are only shown once reviewed against the bye-law text (DCC Parking Control Bye-Laws 2024).

## 6. Legal and licensing (not legal advice; points to confirm are flagged)

- **Facts vs copying.** Scheme name, location, rent, bedrooms, dates and provider are facts, and facts can't be copyrighted.
  - EU **database right** (Copyright and Related Rights Act 2000, Part V) can still apply to repeated, systematic extraction from a database.
  - So we store facts only. No text, photos or brochures are copied. We always link out, read pages a few times a day at most, obey robots.txt, and identify our bot with contact details.
  - We ask the Housing Agency and the LDA for permission (you send the email I draft).
  - **Flag for legal advice** if a provider objects or monetisation starts.
- **Public-data reuse rules (S.I. 376/2021)** may cover the Housing Agency's information, but not the housing charities. That is UNVERIFIED and worth confirming.
- **OpenStreetMap (ODbL):** every map must show "© OpenStreetMap contributors" with the ODbL licence named. Files we derive from OpenStreetMap are published openly under ODbL and kept separate from council data, so the share-alike rule never reaches council data [S: OSMF FAQ].
- **CC BY 4.0 credits:** one sources list per page (reusing `_includes/sources.html`).
- **GDPR:** the products collect **no personal data**.
  - The eligibility check and the "near me" location both run in your visitor's browser. Location is used only after a tap and is never sent anywhere.
  - Telegram followers are held by Telegram, not us.
  - We add a short `/privacy/` page saying exactly this, and covering GoatCounter.
- **Independence wording** on every page: an independent service, not official; providers decide eligibility and allocation; parking rules change; signs on the street override this site.
- **GitHub Pages terms** ban using it for a site "primarily directed at… commercial transactions" [S].
  - Ads on an information site are a grey area.
  - **Decide hosting before adding ads**; moving to Cloudflare Pages is the escape route. Its free-tier terms are UNVERIFIED.
  - GoatCounter's free-plan limits are also UNVERIFIED.

## 7. Recommended architecture: keep the current site, add nothing new to run

```
Official websites ──(GitHub Actions on a timer; Python using only built-in libraries; reuses existing helpers)──► change spotted
   └─► draft scheme record checked by the script ─► pull request "New scheme: X" with an alert preview
          └─► you tap Merge ─► existing deploy (static.yml) ─► malavnaik.com/cost-rental/<scheme>/
                 └─► alert job (on a timer): page is live? ─► Telegram channel + RSS
Council open data + OpenStreetMap ──(weekly Action)──► data/parking/<county>.json ─► Leaflet map island
Any failure ──► one plain-English GitHub Issue (existing pattern), closed automatically on the next good run
```

**Where the data lives:**
- Each scheme is one file in a Jekyll collection, `_cost_rental/<slug>.md`, with data only in its front matter.
- Jekyll builds the scheme pages, the RSS feed (`cost-rental/feed.xml`, built like `sitemap.xml`) and the hub list.
- No generator code and no database.

**Status:**
- Open / closing soon / closed is worked out from the verified dates. This happens at build time and again in the visitor's browser, so a deadline flips on time even between builds.

**Secrets:**
- `TELEGRAM_BOT_TOKEN` is stored only in GitHub → Settings → Secrets. It is never in the repo.

**Map tiles:**
- **CARTO basemaps**: free for commercial use up to 1M tile requests a month [S], no key, and light and dark styles that match the site.
- The map loads only when the visitor taps "Show map". The list view is the default, which cuts tile use and helps speed.
- Plan B is self-hosted Protomaps tiles if usage nears the cap.

**Place search:**
- Uses a list of towns and Dublin areas built from OpenStreetMap at build time.
- No outside address-search service. Nominatim, OpenStreetMap's free one, forbids autocomplete and heavy use. Eircode lookups are paid.

**Alternatives considered and rejected:**

| Option | Why not |
|---|---|
| Cloudflare Workers + D1/KV | Only needed for web push or email; it adds a second platform, secrets and GDPR duties. Keep as the Phase-4 option |
| Firebase | Ties us to Google, and still needs somewhere to store and send pushes; no advantage over Telegram |
| Next.js / Vercel / any rebuild | Risks the current URLs and rankings; no gain |
| MapLibre + vector tiles now | About 800 KB of extra JavaScript; Leaflet is already pinned in the repo |
| Scraping every 15 minutes | Wins nothing under lottery allocation, and is more aggressive toward providers' websites |

## 8. Cost assessment: €0 a month

| Item | Free terms | Where the limit bites (estimate) | What we do then |
|---|---|---|---|
| GitHub Pages | 1 GB site, 100 GB/month soft bandwidth [S] | At about 1M visitors a month without Cloudflare caching | Cloudflare already caches; then move to Cloudflare Pages (decided with you) |
| GitHub Actions | Free for public repos [S] | Never at our usage (a few minutes a day) | — |
| Telegram | Free; the bot sends **one** message and Telegram delivers it to every follower [S] | Effectively never: follower numbers don't change our cost | — |
| Copy-paste drafts | Free, posted by hand | — | — |
| CARTO tiles | 1M requests a month for commercial use [S] | **First limit we'd hit**: about 20k map opens a month (assumes about 50 tiles per open, an estimate) | Tap-to-load map; switch to self-hosted Protomaps |
| Overpass (OpenStreetMap) | Fair use | One weekly run | — |
| GoatCounter | UNVERIFIED | Check before 50k visitors a month | Decide with you |

**Traffic scenarios (estimates):**

| Visitors a month | Hosting | Tiles a month (40% open the map) | Cost | Your upkeep |
|---|---|---|---|---|
| 100 / 1k | Trivial | 2k / 20k | €0 | 15–30 min a week |
| 10k | Trivial | 200k | €0 | 15–30 min a week |
| 50k | Fine | **≈1M, at the cap** | €0, if the map stays tap-to-load | Same |
| 100k | About 45 GB from GitHub at worst | Over the cap, so tiles switch to Plan B | €0 | Same |
| 1M | Over Pages' soft limit | Plan B | €0 possible on Cloudflare Pages (UNVERIFIED) | A move would need your approval |

Paid options are never switched on automatically. When a limit gets close, an issue warns you first.

## 9. Alert strategy

| Channel | How | Automated? |
|---|---|---|
| **Telegram channel** "Cost Rental Ireland – malavnaik.com" | You create the channel and the bot (BotFather) and make the bot an admin; the bot posts with `sendMessage` to `@channel`; free; it obeys Telegram's "retry after" signal | Fully |
| **A second messaging channel** | Its official API does **not** support posting to channels [S]. The bot would open an issue with the message ready to copy, to paste by hand | Manual by necessity. No unofficial tools, ever. **Dropped from this round (§0)** |
| **RSS** `/cost-rental/feed.xml` | Built by Jekyll; people can turn it into email alerts themselves with services like Blogtrottr | Fully |
| Email | Free tiers cap at about 100–300 subscribers or 300 emails a day [S], and we'd hold addresses | **Not now** |
| Web push | Needs a server holding subscriptions; on iPhone it only works for sites added to the Home Screen [S] | **Not now.** Revisit if Telegram + RSS reach a ceiling |

**Safety steps before any alert:**
1. The record is approved: merged by you.
2. It passes all field checks.
3. The scheme page is live on malavnaik.com (HTTP 200).
4. The event has never been sent. Each event has a key: `slug + event`, where the event is `opened`, `closing-48h` or `changed:<field>`.
5. The event is written to `data/cost-rental/alerts-log.json` as **pending** and committed.
6. The alert is sent.
7. It is marked **sent**, with the Telegram message id.

If a run finds a pending alert from an earlier run, it does **not** resend. It opens an issue asking you to check, so subscribers never get duplicates.

The message includes only verified fields, in the format from your brief.

## 10. Risks and limits

| Risk | How we handle it |
|---|---|
| A provider redesigns its site, so change-spotting breaks | We watch whole-page text changes, not fragile page structure. Any change opens a PR or issue; silence for more than 7 days on a source raises a "stale" issue |
| A provider objects to our bot | Permission emails, polite rate, robots.txt obeyed. We can switch that source to "link only" in one config line |
| Rules change (Budget, new regulation) | Yearly re-check issue plus one at Budget time; every page shows "rules checked on" |
| A wrong "free parking" label leads to a fine | Strict tag rules (§11), confidence labels, a "signs override" notice, "report a problem" on every spot |
| Telegram is less used in Ireland than some other messaging apps (estimate) | RSS too; optional copy-paste drafts for a channel posted by hand |
| GitHub pauses timed jobs after 60 days without activity in the repo | Regular data commits keep the repo active; site health already warns |
| Ads vs the GitHub Pages and CARTO terms | No ads until hosting is decided with you |
| Search rankings: no guarantees | Measure from a Search Console baseline after launch |

## 11. MVP scope (this build round)

### Cost Rental: GO

- **`/cost-rental/` hub**
  - Contents: what Cost Rental is, an open-now list with a county filter, closing countdowns, closed and archived schemes, an RSS link and alert sign-ups.
  - Search terms targeted: "Cost Rental Ireland" plus the new official name **"Starter Homes for Renters"**.
- **`/cost-rental/eligibility/` checker**
  - Inputs: household adults' net pay (or "estimate from gross"), area, whether anyone owns property, whether the household gets social housing support (including HAP), household size vs bedrooms.
  - Result: indicative, matched against each open scheme's income band, plus the saving against local private rent.
  - Runs entirely in the visitor's browser and stores nothing.
  - The rules come from `ireland_rates.json`.
- **`/cost-rental/how-to-apply/` guide**
  - Covers how it works, documents to prepare (a checklist; nothing is uploaded to us), the lottery, the 72-hour document window, allocation plans and local-employment lotteries, common mistakes, and FAQs (`faq:` structured data).
- **Scheme pages `/cost-rental/<slug>/`**
  - One per real scheme, in the format from your brief: provider, location, rents by bedroom, income band, opening and closing dates, source link, "verified on" date and status.
  - Closed schemes stay up as history.
- **County pages:** only where 3 or more real schemes exist. No near-identical pages.

### Free Parking map: GO, as you decided

- **`/free-parking/` map plus list**
  - The list is the default; the map loads on tap.
  - Filters: area, category, "free at a chosen day and time". The time filter covers council areas whose rules are reviewed; for OpenStreetMap spots it shows the raw opening-hours text.
  - Search uses the town list; "near me" needs a tap.
  - "Get directions" opens Google or Apple Maps.
- **Categories and how each is decided** (tested in code):

| Category | Rule |
|---|---|
| Free public (community-reported) | OSM `fee=no` **and** `access` is yes, public or not set **and** not private, customers, permit or residents |
| Time-limited free | Same as above, plus a `maxstay` value |
| Conditional / free at certain hours | `fee:conditional` or `fee=yes` with hours; the hours are shown |
| Customer-only | `access=customers` (never labelled "free public") |
| Resident permit | Council permit-zone data, or `access=permit`/`residents` (never "free") |
| Paid public | Council meters and zones, or `fee=yes` |
| Free outside charging hours | Council paid zones once their bye-law hours are **reviewed** by you or me |
| Park & Ride, Accessible, EV charging | Their own official layers |
| Private | **Hidden** |

- **Confidence badges** on every spot:
  - **Official** (council or ESB data, with its date);
  - **Official rule** (bye-law reviewed);
  - **Community** (OpenStreetMap, with last-checked date);
  - **Unknown**.
- **Coverage wording:** the map shows the whole Republic from OpenStreetMap, labelled as community data. **Official layers and "free after hours" rules cover the Dublin councils and Galway City only at launch**, and the page says so. No real-time availability claims. A "signs override this map" notice is shown.
- **Pages for Google:** the hub plus `/free-parking/dublin/` at launch. More areas get a page only when they have official data or reviewed rules.

### Not in this round
- The Smart Parking Journey Planner: needs reviewed price rules for each council (next round).
- Web push and email alerts.
- Ads.

## 12. Build order and effort

Effort is counted in Claude working sessions; your time is shown in brackets. Each milestone is its own small commit on the branch. Nothing reaches `main` without your approval.

| # | Milestone | Effort |
|---|---|---|
| **M0** | **Check sources from GitHub's servers** (one manual run on this branch): fetch robots.txt, terms and listing pages for every provider; count OSM free parking in Ireland; check the DCC dataset fields; save a report. Also: draft permission emails to the Housing Agency and the LDA, and suggest allowing those websites in this workspace's network settings | 0.5 (you: send 2 emails, 5 min) |
| **M1** | Eligibility checker, rules in `ireland_rates.json` with quotes, how-to-apply guide, `/privacy/` page, menu and Ireland Guides links | 1–2 |
| **M2** | Scheme collection and pages, hub list and filters, RSS feed, the first currently open schemes typed in by hand from official pages | 1–2 (you: approve the first batch, 15 min) |
| **M3** | Watcher: scheduled job (3 times a day, its own queue, 15-minute timeout) that spots changes, drafts a PR, flips status from the dates, warns of stale sources, and opens and closes issues | 2 |
| **M4** | Alerts: Telegram sender, alert log and no-duplicate rules, optional copy-paste draft issue, private **test channel** for dry runs | 1 (you: create the channel and the bot, add the token as a GitHub secret, 20 min, with click-by-click steps) |
| **M5** | Parking: weekly data build (council layers, OSM, ESB, Park & Ride), classification with tests, Leaflet map island with CARTO tiles, list fallback, town search, Dublin page | 3–4 (you: review the DCC bye-law hours table, 15 min) |
| **M6** | Quality pass (below), MAINTENANCE.md rows, docs, production-readiness report | 1 (you: read the report, approve the merge) |

**Total: about 10–13 sessions.**

**Upkeep after launch:**
- About 15–30 minutes a week: approve new schemes (a few a month, estimated), and glance at any issue.
- Yearly: the rules re-check issue.

## 13. Go / no-go

| Product | Verdict |
|---|---|
| Cost Rental listings, eligibility checker and guide | **GO** |
| Telegram + RSS alerts | **GO** |
| Second messaging channel (manual paste) | **Dropped** (§0) |
| Free Parking map (community + official layers, clearly labelled) | **GO**, your decision. I advised a narrower start; the guardrails above contain the risk |
| Parking Journey Planner | **NO-GO for now.** Needs reviewed price rules for each council |
| Web push, email alerts | **NO-GO for now.** Need a server or money; low gain over Telegram and RSS |
| Ads | **Not yet.** Hosting and licence terms must be decided first |

## 14. Files to create or change (main ones)

**New:**
- Content: `_cost_rental/` (collection), `cost-rental/index.html`, `cost-rental/eligibility/index.html`, `cost-rental/how-to-apply/index.md`, `cost-rental/feed.xml`.
- Scripts and data: `assets/cost-rental.js` (a pure function, `--test`), `scripts/cost_rental.py` (`watch` / `notify` / `--self-test`), `data/cost-rental/sources.json` and `alerts-log.json`.
- Parking: `free-parking/index.html`, `free-parking/dublin/index.html`, `assets/islands/parkingmap.js`, `scripts/parking_build.py` (`--self-test`), `data/parking/*.json`.
- Workflows: `.github/workflows/cost-rental.yml`, `.github/workflows/parking-refresh.yml`.
- Other: `privacy.md`; `tests/fixtures/` (excluded from the site); `docs/ireland-living/RESEARCH.md` (this report, with all source URLs) and `docs/ireland-living/RUNBOOK.md`.

**Changed:**
- `_config.yml`: collection, exclude `tests/`.
- `_layouts/default.html:43`: section highlight.
- `ireland-guides/index.md`, `llms.txt`.
- `_data/ireland_rates.json`: Cost Rental rules.
- `static.yml`: add `node assets/cost-rental.js --test` and the new self-tests.
- `scripts/site_health.py`: stale-data checks, link-check exclusions for closed schemes.
- `MAINTENANCE.md`: "something broke → do this" rows; fix the out-of-date menu line.

**Reused, not rewritten:** `stamps_check.fetch/main_text/fingerprint`, `site_health.gh/issue helpers`, `rent_build` check pattern, the tax rates in `rent_build.py` (exported once so JavaScript and Python share one source), `make_sky.py` Overpass retry, `_includes/faq.html`, `_includes/sources.html`, `schema.html` (`web_app:`, `dataset:`).

## 15. How we'll know it works (before asking you to merge)

1. **Automated checks** (run in every deploy, plus by hand):
   - `--self-test` for each new script, covering:
     - duplicate prevention: the same event twice → sent once;
     - a pending alert left over → no resend, an issue is opened;
     - a source failing → last good data kept and marked stale, no "closed" flip;
     - an expired deadline → closed;
     - the parking category rules (private or customer car parks never come out "free");
     - charging-hours rules, including overnight, Sunday and public-holiday cases.
   - `node assets/cost-rental.js --test`: the €66k/€59k edges, the 35% band, owning property or getting HAP → "not eligible", multi-adult households.
2. **Saved copies of real provider pages** in `tests/fixtures/` (excluded from the site) prove the change-spotting and extraction work.
3. **Telegram dry run** into a private test channel only. Never the public one.
4. **Local Jekyll build:**
   - Playwright screenshots on a phone and a desktop, light and dark;
   - keyboard-only walk-through;
   - axe accessibility check (target WCAG 2.2 AA);
   - Lighthouse (performance and SEO);
   - the existing alt-text and identity checks;
   - lychee link check.
5. **Regression:** `docs/content-check.py` snapshot proves the existing pages' text and links didn't change; `/rent/`, `/dublin-bikes/` and the sitemap still build.
6. **Checks against official sources by hand:** every launch scheme compared field by field with its official page (a table goes in the readiness report). The DCC bye-law hours are checked against the bye-law PDF.
7. **Production-readiness report:**
   - findings reviewed from the angles your brief listed: architect, security, data, reliability, SEO, accessibility, and a visitor urgently searching;
   - then your approval;
   - then the merge to `main`;
   - then a live check (pages load, sitemap, Rich Results test, first Telegram post).

## 16. What you need to do now

1. **Approve this plan** (the button below).
2. **During M0:** send the two permission emails I'll draft, about 5 minutes.
3. **During M4:** create the Telegram channel and bot, following my click-by-click steps, about 20 minutes.

**How to check it worked:** after each milestone I'll show you screenshots and a plain-English summary on this branch. Nothing goes live until you say so.
