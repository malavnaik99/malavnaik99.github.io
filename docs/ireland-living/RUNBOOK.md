# Cost Rental and Free Parking: runbook

Plain-English guide to the two Ireland Living products. Quick fixes are in `MAINTENANCE.md`; this page has the detail.
`docs/` is never published.

## Cost Rental (/cost-rental/)

### How it works
1. **The watcher** (`.github/workflows/cost-rental.yml`, set for six times a day; GitHub skips or delays some runs) reads every official page in
   `_data/cost_rental.yml`. Its memory of each page is kept in GitHub's Actions cache, never in the repo (some landlords'
   terms forbid copying their pages).
2. **The national listing publishes by itself** (since 8 Dec 2026, Malav's choice; off switch: `auto_publish: false` in
   `_data/cost_rental.yml`). Each scheme marked "Applications Open" on https://newstarterhomes.ie/rent/ that isn't on the
   site yet becomes `_cost_rental/(scheme).md` with `auto: true`, committed to `main` by the robot, which then starts the
   deploy. Only facts are taken: name, place, county, landlord, rents, number of homes, closing date and links.
   - **Strict:** it publishes only if every home in the table has a size and a euro rent, the cheapest rent matches
     "Starting From", the sizes match "Bedrooms", the homes add up to "Availability", and the file passes the deploy check.
     Otherwise nothing is published and one issue **"Cost Rental watch: some schemes couldn't be published automatically"**
     lists the scheme and the reason (it closes itself once nothing is left to report).
   - **Kept up to date:** on every run, each open `auto: true` scheme is read again. A new closing date, rent, number of
     homes, landlord or link is copied over, with a line under "Changes" on its page. "Applications Closed" on the listing
     marks it closed. A page taken down marks it `verification_required`, because gone isn't proof of closed. If nothing
     changed, only its "Last checked" day moves on, once a day.
   - **Already on the site:** a scheme is skipped if a file that isn't closed has its listing page as `source_url` or
     `apply_url`, or has the same name and the same rents or closing date. Same name but different facts opens the issue
     above: it may be a second round.
   - **Open again:** when the listing shows a closed scheme as open, the robot reopens its own file (new `added` date, a line
     under "Changes"). Beside a hand-made file it adds a new one, but only with a later closing date; otherwise the issue
     above says so. Hand-made files are changed in one way only: "last checked" moves on (see the end of "The six statuses").
   - **To correct a robot's file by hand:** edit it and delete its `auto: true` line, or the robot puts its facts back.
     Adding a field it doesn't manage (`rent_place`, `note`, `allocation_plan`, `council`) is fine either way.
   - Not covered: the "coming soon" page and schemes advertised only on a landlord's own site (LDA, councils, housing
     bodies). Those still work the old way (3 and 4 below). It is UNVERIFIED whether every scheme appears on the listing.
3. **Any other changed page** opens an issue **"Cost Rental watch: (landlord) page changed"** with the changed lines.
   **You ask Claude** to add or update the scheme. Claude writes `_cost_rental/(scheme).md` from the official page.
4. **You check** every rent and date against the official page, then merge.
4. **The deploy** checks every scheme file (`python3 scripts/cost_rental.py check`) and works out each one's status, Irish-time
   dates, the income each rent needs at the 35% test and the average private rent nearby (`export`). A broken file stops the
   deploy; the live site keeps its last good version.
5. **Alerts** run after every deploy and with each watcher run (see "Alerts" below).
6. **Closed schemes stay up** as "Recently closed". A week after closing, their pages drop out of the weekly broken-link
   check (`scheme_closed_long_ago` in `scripts/site_health.py`), because landlords often take old pages down.

Claude's cloud workspace can't open most Irish sites, so to read an official page Claude starts **Actions → Cost Rental
watch → Run workflow** with `fetch` set to the page's address (`gh workflow run cost-rental.yml -f fetch=URL`) and reads
the page text in the run log. You can do the same with the button.

### A scheme file
Facts only, no copied text. Required: `title`, `description`, `name`, `place`, `county`, `provider`, `rents`,
`apply_url`, `source_url`, `verified`, `added`. Optional: `opens`, `closes`, `homes`, `council`, `rent_place`,
`allocation_plan`, `note`, `status`, `history`, `rents_from`, `available`, `ber`, `auto` (set only by the robot: see 2 above).

- `rents`: `studio`, `1-bed` … `4-bed`, a number in euro a month (cents allowed: `1346.59`). If a landlord gives "from"
  prices or a range, use the lowest, add `rents_from: true` (the table then says "From"), and give the details in `note`.
- `available`: when people can move in, as the landlord words it: `immediately`, `early January`, `late February 2027`.
  `ber`: the energy rating, like `A2`, when every home has the same one.
- `opens` / `closes`: Irish time with its offset, in quotes: `"2026-12-09T12:00:00+00:00"` in winter, `+01:00` in summer.
  A date alone (`2026-12-09`) means the end of that day. No `closes` = "no closing date published".
- `county`: decides the income limit (Dublin: €66,000, as County Dublin is exactly the four Dublin council areas; anywhere
  else: €59,000).
- `council`: optional, shown next to the place. For a Dublin scheme, one of the four Dublin councils exactly.
- `rent_place`: a place id from `data/rent/rents.json` for the private-rent comparison (the check lists them if it's wrong).
- `status`: leave it out and the status comes from the evidence. Set it only to `closed` (closed early, or withdrawn),
  `fully_allocated` (the landlord says every home is taken), `temporarily_unavailable` (the landlord paused it) or
  `verification_required`. "Accepting" can never be typed in.
- `status_note`: optional, one sentence saying why, shown on the site.
- `history`: a list of `{date, change}` for changes after listing (a new closing date, a rent correction).
- `verified`: the day it was last checked against the official page. After checking a scheme with no closing date, move this on.
  `added`: the day it was first listed.
- **A re-let** (the same development advertised again later): give it a new file or a new `added` date, so the alert goes
  out again.

### The home list (/cost-rental/)
- **The sentence at the top** ("1 scheme is taking applications. It closes today at 14:00.") is written by `answer()` in
  `scripts/cost_rental.py` and kept current by `answerText()` in `assets/cost-rental.js`. The deploy stops if it disagrees with the list.
- **"Official listing read today at 10:00"** comes from `_data/cost_rental_read.json`, which the robot saves at its first good
  read each day (one small commit and rebuild a day). After two days without one, the page itself warns visitors.
- County and size filters appear with two or more current schemes, sorting with four. Closed schemes are folded away, never filtered.
- Apply links that serve several schemes tell people which scheme to look for (worked out from the scheme files).

### What each landlord asks for
- `_data/cost_rental_landlords.json` holds one profile per landlord, from its own page: how long people have to send papers, how
  many times they can apply, the most rent it accepts (`pct`), who each home size suits, and its own papers. The note at the
  top of the file explains every field. The usual papers are in `_data/cost_rental_docs.yml` (the Housing Agency's list).
- Used by "Prepare to apply" (one fold-out per landlord), each scheme's page, each scheme's "net income needed" (Clúid's 42%, others
  35%), and the notes on the home list.
- **To change one:** read the landlord's page, change the facts in our own words, and set `checked` to that day. Never copy text.
  `python3 scripts/cost_rental.py check` finds mistakes, and runs before every deploy.
- **A landlord whose page refuses robots** (Tuath): Malav looks and sends a screenshot or the saved page. `how` says where the
  facts came from when it wasn't the page itself. With `checked` as `null`, the site says nobody has checked that landlord.
- After three months the robot opens "landlord rules need reading again".

### The eligibility checker
`assess()` in `assets/cost-rental.js`: six questions, no answer assumed. The result is "likely", "ask the landlord" or "outside the
usual rules", never approval. 34 example households in the file's self-test must give the right answer before every deploy.
Answers stay in the visitor's browser for 90 days.

### Undoing a release
Ask Claude: "Undo the Cost Rental release (name)". It reverts that release's commit on a branch, builds, runs the checks and asks
before publishing. Rehearsed on 23 Dec 2026 with "a checker that assumes nothing": the site built and passed every check. Only
`privacy.md` needed a choice by hand, because a later parking change touched the next line. Visitors' saved ticks survive.

### The six statuses
| Status | When |
|---|---|
| `accepting_applications` | The official page said so at the last check, that check was after any opening date, any closing date is ahead, and the check is recent (`TRUST_DAYS`): the robot's that day and the next, a person's 7 days |
| `opening_soon` | `opens` is ahead |
| `closed` | `closes` has passed, or `status: closed` |
| `fully_allocated` | `status:` only, when the landlord says so |
| `verification_required` | Anything else: the last check is too old, nobody has confirmed that it opened, or it was taken off the official listing |
| `temporarily_unavailable` | `status:` only, when the landlord pauses it |

`status()` in `scripts/cost_rental.py` and `schemeStatus()` in `assets/cost-rental.js` hold the same rules: change both. `scripts/cost_rental_cases.json` lists examples
that both must pass before every deploy. Every
number on the pages comes from that one result, and the deploy stops if a built page disagrees (`check-pages`). Until 22 Dec 2026
a scheme with no closing date counted as open for ever, and Waterfall Heights showed as open for 4 days after it closed.

**A scheme you added by hand** has its own official page read on every run too. A change opens "(scheme) page changed"; then only a
person can confirm it. If the page still reads as it did when a person last checked it, that counts as a check, and
`verified` moves on by itself once a day (`still_the_same()`).

**The rules** (limits, who can apply, documents) are watched too: the Housing Agency's questions and answers, section 31 of the
Act (it lists each new regulation) and the landlords' pages. A change opens an issue; the rules themselves are changed by hand,
in `_data/ireland_rates.json` and the pages.

**The RSS feed** (`feed_items()`): a new entry when a scheme is listed, reopens, opens or changes its closing date. Titles start
with the status. Closed schemes leave after 30 days.

### Alerts
- Sent for: a scheme newly listed (within 3 days of `added`), a scheme that has just opened (if it was listed before it
  opened), and a scheme closing within 48 hours. Each one once only, recorded in `docs/ireland-living/alerts-log.json`.
- The log entry is saved as `pending` **before** sending and `sent` after. If a run dies in between, the alert is never resent
  automatically; an issue **"Cost Rental alerts: an alert may not have gone out"** opens instead.
  - **Mark as handled:** change that entry's `"state"` to `"handled"` in the log and commit.
  - **Resend:** delete that entry from the log and commit; the next run sends it if it is still due.
- An alert is only sent once the scheme's page is live on malavnaik.com (it checks the page first).
- Copy-paste drafts: with `paste_drafts: true` in `_data/cost_rental.yml`, each alert also opens an issue
  **"Alert to paste: …"** with its text, for a channel you post to by hand. Off by default. Only official ways of posting
  are used: no unofficial automation of any messaging app.

### Setting up the alert channels (once)
**Telegram channel and bot:**
1. In Telegram, start a **New Channel** (the new-message pencil button, or ☰ on a computer) → name it (e.g. "Cost Rental Ireland – malavnaik.com") → **Public** → pick the link
   name (e.g. `costrentalireland`).
2. Open **@BotFather** → `/newbot` → give it a name and a username ending in `bot`. BotFather replies with a **token**.
   Treat it like a password: never paste it in a chat, a file or an issue.
3. In your channel: **Channel info → Administrators → Add Admin** → search your bot → allow **Post Messages** → Save.
4. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**: name `TELEGRAM_BOT_TOKEN`,
   value: the token → **Add secret**.
5. Test first on a second, throwaway public channel (bot as admin there too): **Actions → Cost Rental watch → Run workflow**,
   `test_chat` = `@your_test_channel` → **Run workflow**. One post marked "TEST" should appear. Nothing goes to the real
   channel.
6. Ask Claude to set `telegram: https://t.me/(link name)` in `_data/cost_rental.yml`. From then on alerts go out by themselves,
   and the link appears on /cost-rental/.

### Adding a landlord's page to watch
Add it to `sources:` in `_data/cost_rental.yml` with `check: auto` (only if its robots.txt allows it; the watcher checks
again on every run) or `check: manual` if it refuses automated visits.

## Free parking (/free-parking/)

- **Data:** `data/parking/osm.json` (OpenStreetMap, ODbL 1.0, © OpenStreetMap contributors) and `data/parking/official.json`
  (council accessible bays from data.gov.ie, CC BY 4.0). Kept as separate files because their licences differ. Counts for
  the pages: `_data/parking_summary.json`.
- **Refresh:** every Monday 04:41 UTC, `.github/workflows/parking-refresh.yml` runs `scripts/parking_build.py`. It refuses to
  save if fewer than 20,000 car parks or 1,000 free ones come back, if free ones drop by more than 20% in a week, if
  coordinates fall outside Ireland, or if a council dataset is empty. On failure the live map keeps last week's data and an
  issue **"Parking map: weekly refresh failed"** opens (it closes itself after the next good run).
- **The rule that matters most** (`category()` in the script, tested on every deploy): "free" only when OpenStreetMap says
  `fee=no` and the car park is open to the public. Customer-only, permit and resident parking is never "free"; private
  parking and car parks with unknown charges are left out.
- **Adding a council dataset:** add its data.gov.ie id to `OFFICIAL` in the script, then run
  `python3 scripts/parking_build.py probe` on GitHub Actions to see its fields (this workspace can't reach data.gov.ie).
- **Map pictures:** OpenStreetMap's own tile server, loaded only when a visitor taps "Show these on a map" (light use, as its
  usage policy asks). CARTO, the plan's first choice, needs an API key since autumn 2026, so it isn't used. If use grows
  a lot, switch to a provider with a free tier and no key, or self-hosted tiles.
- **Sunrise and sunset spots:** the builder also downloads every viewpoint (`tourism=viewpoint`) and beach (`natural=beach`)
  in the Republic. A free car park within 400 m of one (straight line) gets `"v": [kind, name, metres, view ranges]`. The
  view ranges come only from the viewpoint's own `direction=` tag ("W", "270", "200-340", "0-360"; a single direction
  means about 90° around it); a beach's direction is never guessed. The app compares them with the day's sunrise or
  sunset direction from `assets/sun.js` (NOAA's solar calculation, in the browser; `node assets/sun.js --test` checks it
  against reference times from the Astral library on every deploy). Fewer than 500 viewpoints and beaches in a download
  fails the refresh, like the other checks.
- **The app look:** logo `assets/free-parking/logo.svg` (a blue parking sign with a setting sun), icons and the share
  picture beside it, home-screen settings in `free-parking/manifest.webmanifest` (pages pick them with `app:` in their
  front matter, read by `_layouts/default.html`). The share picture and icons were drawn from the logo with a browser;
  to change the logo, ask Claude to redraw them too.
- **Not built yet (on purpose):** "free outside charging hours" for council paid zones (needs each council's bye-law hours
  checked by a person), EV chargers (the ESB dataset was last updated Dec 2024), real-time spaces (no verified live source).
