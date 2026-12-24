# Five-product UX and quality audit, 24 December 2026

Products: /rent/, /cost-rental/, /free-parking/, /employment-permits/, /india-eu-trade/. All five were rebuilt on 23 December 2026, so
this audit looked for what was still wrong, not for a new look. Severity: P0 critical, P1 high, P2 medium, P3 low.
Test evidence is in QA_TEST_RESULTS.md, changes in IMPLEMENTATION_LOG.md.

## How the site is built

A static Jekyll site on GitHub Pages. No framework, bundler or package.json; each tool is one HTML page plus one plain JavaScript file.

| Tool | Page | Script | Data (who refreshes it) |
|---|---|---|---|
| Rent | `rent/index.html` | `assets/rent.js` | `data/rent/rents.json` (weekly job, CSO and RTB) |
| Cost Rental | `cost-rental/`, `_layouts/scheme.html` | `assets/cost-rental.js` | `_cost_rental/*.md` → `_data/cost_rental_build.json` (watcher several times a day, every deploy) |
| Free Parking | `_includes/parking-finder.html` | `assets/islands/parkingmap.js`, `sun.js` | `data/parking/*.json` (weekly job, OpenStreetMap and councils) |
| Employment permits | `employment-permits/index.html` | `assets/permits.js` | `_data/permits.json`, `employers.json` (monthly job, official workbooks) |
| India–EU trade | `_includes/trade/page.html` | `assets/india-eu-trade.js` | `_data` trade files (checked weekly, facts confirmed by a person) |

Shared by all: `_layouts/default.html` (header, theme, footer, metadata), `assets/site.css` (tokens at the top), `assets/site.js` (theme,
menu, lazy loading), `faq.html`, `sources.html`, `schema.html`, and now `more-tools.html`. Shared by Rent and Cost Rental: the section
bar (`.rr-bar`) and one set of tax rates. Libraries, all kept on this site: Chart.js (rent only), Leaflet (parking map only, after a tap).

Duplication seen: three section bars (`.rr-bar`, `.pm-nav`, `.tr-onpage`) and two copies of a small spelling function (rent, parking).
Merging the bars would touch every tool for no visible gain, so they were left; the spelling function is 10 lines and the two
scripts never load together.

## The Cost Rental count: is there an inconsistency?

**Partly, and it was small. The pages share one source and were not showing different stale data.** Verdict by cause:

1. *Data:* no conflict. /cost-rental/, /ireland-guides/ and every scheme page read `_data/cost_rental_build.json`. On 24 December all say 0 open.
2. *Counting rule:* **confirmed fault.** /ireland-guides/ dropped a scheme at its closing moment; /cost-rental/ kept it until just after. At
   16 December 12:00:00 one said 4 and the other 5. It lasted an instant, but the rules did differ. Fixed.
3. *Stale content:* **confirmed fault.** The site search (Ctrl+K) showed each scheme's status as of the last build, so it could say
   "Accepting applications" after closing, until the next deploy. It now shows the closing date, which can't go out of date.
4. *Caching:* Cloudflare can serve a page up to 10 minutes old. The browser recounts on load, so visitors see the right number. A tool that
   reads only the page's code can see a count as old as the last build. Known limit, not fixed.

## Issue register

| # | Tool | Sev. | Finding | Status |
|---|---|---|---|---|
| 1 | Cost Rental | P1 | Open-scheme count used two rules (above) | Fixed, tested at 31 moments |
| 2 | Cost Rental | P1 | Site search showed a status that could be out of date | Fixed |
| 3 | Cost Rental | P1 | With nothing open, the main button was still "Find available homes" | Fixed: eligibility check and alerts come first |
| 4 | Cost Rental | P1 | The only tool with no browser test | Fixed: `scripts/products_test.js` |
| 5 | Rent | P1 | "D8", "galwya" and "maynoth" found nothing | Fixed |
| 6 | Parking | P1 | /free-parking/dublin/ jumped as it loaded on wide screens (layout shift 0.26, limit 0.1) | Fixed: 0.03 |
| 7 | Parking | P1 | "Check who may park" labels failed the contrast rule in light mode (4.33, needs 4.5) | Fixed site-wide in the colour token |
| 8 | Parking | P1 | Opened on an empty half screen with nothing to tap | Fixed: six places to start from |
| 9 | Parking | P2 | On wide screens the map was hidden behind a small word, with 40% of the page empty | Fixed: it stands beside the list and asks before loading |
| 10 | All | P1 | None of the five linked to any other | Fixed: "More free tools" on each |
| 11 | Trade | P1 | On phones the Partner Finder was out of sight in the section bar | Fixed: first in the bar, as a button |
| 12 | Permits, Trade | P2 | Section bars cut off on phones with no sign of more | Fixed: the edge fades |
| 13 | Cost Rental | P2 | 16 px narrower each side than the header and other tools | Fixed |
| 14 | Rent | P3 | A table's empty corner cell was marked as a heading | Fixed |
| 15 | Rent test | P2 | `rent_test.js` failed at random: it read the address too early | Fixed |
| 16 | Cost Rental | P3 | With nothing open, "0" appears in five places | Open: each is accurate; worth trimming |
| 17 | Trade | P3 | The section bar doesn't mark where you are, as the permits one does | Open |
| 18 | Permits | P2 | On phones an employer's yearly history is only a tiny chart until the row is opened | Open: acceptable, watch with real people |
| 19 | All | P2 | One 235 KB stylesheet (51 KB sent) serves every page | Open: splitting it is a structural change |
| 20 | Permits, Trade, Parking | P2 | Main content at 2.6 s in the lab on a slow phone (parking up to 3.4 s in some runs); target 2.5 | Open: the shared stylesheet, fonts and the car park file |

No P0 was found.

## Product by product

**Rent.** Strengths: the answer is on the first screen; official source and period beside the figure; old figures say so. Weakness: search
was unforgiving (fixed); a long page (about 9,800 px on a phone).

**Cost Rental.** Strengths: five honest states, dates to the minute, a check date on each scheme, private checker. Weakness: the
empty state was designed as if homes were always open (fixed).

**Free Parking.** Strengths: "Free" is used only where public access is recorded, and "check who may park" is always a group apart. Weakness: a
cold start (fixed); 2,471 car parks rest on volunteers' data and almost none has a check date, which no design can repair.

**Employment permits.** Strengths: "Past permits, not job openings" sits directly above the search; like-for-like months; corrections listed.
Weakness: nine sections in one page; the phone bar hid most of them (improved).

**India–EU trade.** Strengths: status first ("Not in force yet"), every duty with source and year, four directions. Weakness: the longest and
densest of the five (about 11,200 px on a phone, 15,000 on the direction pages).

## Technical risks

- Parking depends on one OpenStreetMap server; an outage delays the weekly refresh (the old copy stays, an issue opens).
- Cost Rental depends on the layout of official pages; if the robot can't read them for two days the page says so.
- The first unattended employment permits update is due from 3 January 2027 and hasn't happened yet.
- Security: names from data files are inserted as text, not HTML, in the scripts read. No keys were seen in the files read; a full security audit was done on 23 December and wasn't repeated.
