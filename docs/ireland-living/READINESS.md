# Production-readiness report: Cost Rental and Free Parking

7 December 2026, branch `claude/nifty-hypatia-7qebbg`. Nothing is on `main` or the live site yet. Not published (`docs/`).

## Verdict

**Ready to merge, once Malav approves.** Every check below passed. Merge soon if you can: four of the seven schemes
close between 9 and 11 December, and after that they move to "Recently closed".

## What goes live

| Page | What it does |
|---|---|
| /cost-rental/ | Every checked Cost Rental scheme: open now, opening soon, recently closed, on a closing-date board (a bar per scheme), with county and home-size filters, live countdowns, a ticking "closes next" clock with a calendar reminder (.ics) download, and, once the visitor has used the checker, a pill on each scheme ("Fits your 35% budget" / "Above 35% rent limit") and a "Schemes I may qualify for" switch |
| /cost-rental/(scheme)/ ×7 | Rents, Irish-time dates, income limit, income needed at the 35% test, average private rent nearby, official links |
| /cost-rental/eligibility/ | Eligibility checker: net income from gross pay (single, or married / civil partners taxed jointly, with a tax breakdown), the €66,000 / €59,000 limit, the most rent that passes the 35% test. Answers are kept in the visitor's browser (never sent to a server; "Copy link" makes a shareable link with them after "#", which the page removes from the address once read); an apply checklist on both pages keeps its ticks the same way. Ctrl+K also runs commands (theme, Gujarati, checker steps, filters) |
| /cost-rental/how-to-apply/ | Steps, the lottery, the 72-hour deadline, documents, common mistakes |
| /cost-rental/feed.xml | RSS feed of new schemes |
| /free-parking/, /free-parking/dublin/ | Finder for the nearest car parks marked free, by town or "Near me"; map only on request |
| /privacy/ | No cookies, no accounts, no forms; what the tools and alerts do |

Plus: Ireland Guides lists them, the menu highlights them, the sitemap and llms.txt include them, every page gets a
Privacy link in the footer.

**Automatic jobs** (all free GitHub Actions):
- Cost Rental watch: 3 times a day, plus after every deploy.
- Parking map refresh: Mondays.

Both report failures as plain-English issues that close themselves. Fixes are in MAINTENANCE.md and `RUNBOOK.md`.

## Checks run

| Check | Result |
|---|---|
| `cost_rental.py --self-test`, `check` (7 schemes) | Passed, 0 problems |
| `node assets/cost-rental.js --test` (tax estimate incl. married couples, scheme fit, shareable answers, calendar file, status, board) | Passed |
| Cost Rental app in a real browser (desktop, iPhone 13, light, reduced motion, no JavaScript): 80 checks | All passed, no page errors |
| `parking_build.py --self-test` (what counts as "free") | Passed |
| Test runs on GitHub's servers | Passed: watcher, alerts (nothing sent: no channel set), parking data build |
| Finder in a real browser (12 checks) | All passed, no console errors: town search (1,624 cities, towns, suburbs and villages), same-named places, unknown town, Near me, kinds to show, accessible bays, map follows the list, Dublin start |
| Accessibility (axe, WCAG 2.2 AA), 9 pages, light and dark | 0 violations |
| Lighthouse, 4 new pages (local test server) | Performance 93–95, Accessibility 100, SEO 100, Best practices 96 |
| Lighthouse, 2 existing pages for comparison | Performance 94, Best practices 96 |
| Regression: every existing page's text and links, `main` vs branch | Only intended changes: the footer Privacy link, and the new guides on Ireland Guides |
| Employer's-client name scan (`site_health.py`) over the repo | 0 lines |
| Keyboard only (finder) | Search with Enter, Tab to each control, Space to tick: works |
| Parking safety check, for real | During testing a backup OpenStreetMap server sent incomplete data (1,724 free car parks instead of 2,482). The check refused it and nothing was saved. The builder now also refuses answers a server marks as partial |

The 96 for best practices is the same on existing pages. It comes from the test machine blocking GoatCounter.

## Each scheme against its official page (checked 7 Dec 2026)

| Scheme | Landlord | Rents (€ a month) | Dates (Irish time) | Checked against |
|---|---|---|---|---|
| The Crossings (Phase 3), Adamstown | LDA | studio 1,024 · 1-bed 1,380 · 2-bed 1,550 · 3-bed 1,792 ("from" prices) | closes Wed 9 Dec, 12:00 | lda.ie scheme page |
| Oscar Traynor Woods, phase two | Clúid Housing | 1-bed 1,245 | closes Wed 9 Dec, 17:00 | newstarterhomes.ie |
| Kilcarbery Grange, Clondalkin | Tuath Housing | 1-bed 1,285 | closes Thu 10 Dec, 14:00 | newstarterhomes.ie (Tuath's site blocks robots) |
| 35/36 Park Street, Monaghan | Monaghan County Council | 1-bed 673 · 2-bed 934 (lowest of each) | closes Fri 11 Dec, 09:00 | newstarterhomes.ie (monaghan.ie blocks robots) |
| Parklands Parade, Citywest | Tuath Housing | 2-bed 1,346.59 | opens Mon 7 Dec, 14:00; no closing date given | newstarterhomes.ie |
| Swiftbanks | Tuath Housing | 1-bed 1,375 | opens Mon 7 Dec, 14:00; no closing date given | newstarterhomes.ie |
| Waterfall Heights, Cork | Respond | 1-bed 1,313.50 · 2-bed 1,537.50 · 3-bed 1,739 | no closing date given | respond.ie |

**Please check two things yourself before merging:**
- open each official link (on each scheme's page);
- confirm the rents and closing times.

That is the "you approve each scheme" step you chose.

## Review from each angle

- **Architecture:** the same Jekyll site and GitHub Actions. No new server, database, paid service or account.
  - Schemes are plain files.
  - Parking data is two JSON files rebuilt weekly.
  - The map library is the copy already in the repo.
- **Security:**
  - No secrets in the repo. The only secret is `TELEGRAM_BOT_TOKEN`, stored in GitHub Secrets once you create it.
  - Every name taken from outside data is shown as plain text, never as code.
  - Workflow inputs are passed safely, not pasted into commands.
- **Privacy:** nothing is collected.
  - The checker runs in the browser.
  - "Near me" works only after a tap and never leaves the device.
  - No cookies.
- **Data accuracy:**
  - Cost Rental: a person checks every scheme against its official page before it goes live.
  - Parking: "free" is used only when OpenStreetMap says no charge *and* the car park is public.
    - Customer, permit and resident parking is never called free.
    - Car parks whose charges are unknown are left out.
    - Every page says the signs come first.
    - No real-time claims.
- **Reliability:** each job checks its data before saving, keeps the last good data on failure, and opens an issue.
  - Alerts are logged before sending, so none can go out twice.
  - The deploy re-runs every check, so a broken file can't reach the site.
- **SEO and answer engines:** each page has:
  - its own title and description;
  - FAQ and web-app structured data (Dataset for the parking data);
  - breadcrumbs, a sitemap entry and an llms.txt entry.

  Scheme pages carry the development name and place people search for.
- **Accessibility:** 0 axe violations. Every control has a label. Works by keyboard. The map is optional: the list carries everything.
- **A visitor in a hurry:** the open schemes and their closing times are at the top. "Apply on the official page" is the first button. Parking answers come after one tap.

## Changes from the plan (all explained in `RESEARCH.md` §0)

1. **Alerts are Telegram and RSS only.** The second messaging channel was dropped from this round.
   - Each alert can instead open an issue with its text, to paste by hand anywhere.
   - This is off by default (`paste_drafts` in `_data/cost_rental.yml`).
2. **The parking map shows OpenStreetMap's own map images**, as the bikes map already does, and only on request.
   - CARTO, the planned provider, now needs an API key.
3. **The watcher opens an issue rather than a draft pull request.** A person writes each scheme, with Claude's help.
4. **Not built this round:**
   - EV chargers (the official data is two years old);
   - "free outside charging hours" (each council's bye-law hours need checking by a person);
   - a journey planner.

## Known limits

- The parking finder covers only car parks whose charges someone has recorded in OpenStreetMap: 2,482 marked free out of
  35,403 car parks. It will grow as people add details. The pages say so.
- The town search lists cities, towns, suburbs and villages from OpenStreetMap. If two places share a name, a "near …" hint
  tells them apart, but not always perfectly.
- OpenStreetMap's map-image server is meant for light use. The map loads only on request to keep it light. If the site gets
  very busy, switch providers (RUNBOOK).
