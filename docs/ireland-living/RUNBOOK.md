# Cost Rental and Free Parking: runbook

Plain-English guide to the two Ireland Living products. Quick fixes are in `MAINTENANCE.md`; this page has the detail.
`docs/` is never published.

## Cost Rental (/cost-rental/)

### How it works
1. **The watcher** (`.github/workflows/cost-rental.yml`, 06:17, 12:17 and 18:17 UTC) reads every official page in
   `_data/cost_rental.yml`. A changed page opens an issue **"Cost Rental watch: (landlord) page changed"** with the changed
   lines. Its memory of each page is kept in GitHub's Actions cache, never in the repo (some landlords' terms forbid copying
   their pages).
2. **You ask Claude** to add or update the scheme. Claude writes `_cost_rental/(scheme).md` from the official page.
3. **You check** every rent and date against the official page, then merge. Nothing reaches the site without that.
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
Facts only, no copied text. Required: `title`, `description`, `name`, `place`, `county`, `council`, `provider`, `rents`,
`apply_url`, `source_url`, `verified`, `added`. Optional: `opens`, `closes`, `homes`, `rent_place`, `allocation_plan`,
`note`, `status`, `history`.

- `rents`: `studio`, `1-bed` … `4-bed`, a number in euro a month (cents allowed: `1346.59`). If a landlord gives "from"
  prices or a range, use the lowest, add `rents_from: true` (the table then says "From"), and give the details in `note`.
- `opens` / `closes`: Irish time with its offset, in quotes: `"2026-12-09T12:00:00+00:00"` in winter, `+01:00` in summer.
  A date alone (`2026-12-09`) means the end of that day. No `closes` = "no closing date published".
- `council`: for a Dublin scheme, one of the four Dublin councils exactly (it decides the €66,000 / €59,000 limit).
- `rent_place`: a place id from `data/rent/rents.json` for the private-rent comparison (the check lists them if it's wrong).
- `status`: only `postponed`, `withdrawn` or `closed` (closed early). Otherwise the status comes from the dates.
- `history`: a list of `{date, change}` for changes after listing (a new closing date, a rent correction).
- `verified`: the day you checked it against the official page. `added`: the day it was first listed.
- **A re-let** (the same development advertised again later): give it a new file or a new `added` date, so the alert goes
  out again.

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
