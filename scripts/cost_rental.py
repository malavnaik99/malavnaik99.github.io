"""Cost Rental schemes on malavnaik.com/cost-rental/: data checks and watching the official pages.

    python3 scripts/cost_rental.py --self-test     offline tests (run in every deploy)
    python3 scripts/cost_rental.py check           every scheme in _cost_rental/ is complete and sensible (every deploy)
    python3 scripts/cost_rental.py export          _data/cost_rental_build.json for the pages: status, Irish dates, rent
                                                   comparison (every deploy, after check; not committed)
    python3 scripts/cost_rental.py watch           3 times a day: did an official page change? (one issue per page)
    python3 scripts/cost_rental.py notify          after each check: free alerts for schemes on the live site
                                                   (Telegram channel post + a WhatsApp draft issue), each sent once
    python3 scripts/cost_rental.py notify-test @x  post a sample alert to a test Telegram channel (nothing logged)
    python3 scripts/cost_rental.py fetch URL ...   print a page's text and links, to add a scheme from GitHub's servers
                                                   (add --grep WORD to also see the raw HTML around WORD)

A scheme is one file, _cost_rental/<name>.md, whose front matter holds only facts checked on the landlord's own
page (see docs/ireland-living/RUNBOOK.md for the fields). Nothing is published without a person checking it:
the watcher only opens an issue saying which official page changed and what changed on it.

The watcher keeps the last copy of each page in .cache/cost-rental/ (restored between runs by the workflow's
cache, never committed), because some landlords' terms forbid storing copies of their pages in public.
"""
import datetime as dt
import difflib
from decimal import ROUND_CEILING, Decimal
import json
import os
import re
import sys
import urllib.parse
import urllib.robotparser
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rent_build import COUNTIES  # noqa: E402  (one county list for the whole site)
from stamps_check import fetch, fingerprint, main_text  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RENTS = ROOT / "data/rent/rents.json"      # RTB/CSO average rents, refreshed weekly by scripts/rent_build.py
RULES = ROOT / "_data/ireland_rates.json"  # income limits and the 35% test, each with its official quote
BUILD = ROOT / "_data/cost_rental_build.json"
ALERTS_LOG = ROOT / "docs/ireland-living/alerts-log.json"  # every alert ever sent: what makes each one go out once
SETTINGS = ROOT / "_data/cost_rental.yml"
SCHEMES = ROOT / "_cost_rental"
CACHE = ROOT / ".cache/cost-rental"
IRL = ZoneInfo("Europe/Dublin")
SITE = "https://malavnaik.com"
RUN_URL = f"{os.environ.get('GITHUB_SERVER_URL', '')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
DUBLIN_COUNCILS = {"Dublin City Council", "Dún Laoghaire-Rathdown County Council", "Fingal County Council",
                   "South Dublin County Council"}
SIZES = ("studio", "1-bed", "2-bed", "3-bed", "4-bed")
REQUIRED = ("title", "description", "name", "place", "county", "council", "provider", "rents", "apply_url", "source_url",
            "verified", "added")
OPTIONAL = ("opens", "closes", "homes", "rent_place", "allocation_plan", "note", "status", "history")
STATUSES = ("postponed", "withdrawn", "closed")  # set by hand only when the dates can't say (e.g. no closing date)
RESERVED = {"eligibility", "how-to-apply", "feed", "index"}  # page names already used under /cost-rental/
WHEN = re.compile(r"^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d)?$")  # a date, or a date and Irish time with offset
LINK_RE = re.compile(r"<a\b([^>]*)>(.*?)</a>", re.S | re.I)
HREF = re.compile(r"""\bhref=["']([^"'#]+)["']""", re.I)
LABEL = re.compile(r"""\baria-label=["']([^"']+)["']""", re.I)


def links(html):
    """(href, text) for each link; a link with no text (e.g. a card's picture) uses its aria-label."""
    out = []
    for attrs, inner in LINK_RE.findall(html):
        href = HREF.search(attrs)
        text = re.sub(r"<[^>]+>|\s+", " ", inner).strip() or (LABEL.search(attrs) or [None, ""])[1]
        if href:
            out.append((href.group(1), text))
    return out
FAIL_DAYS = 2  # a page unreadable for this long gets an issue (shorter outages are normal)


# ---------- reading and checking scheme files ----------

def front_matter(path):
    parts = path.read_text(encoding="utf-8").split("---", 2)
    if len(parts) < 3 or parts[0].strip():
        raise ValueError("doesn't start with front matter between --- lines")
    return yaml.safe_load(parts[1]) or {}


def load_schemes():
    return {p.stem: front_matter(p) for p in sorted(SCHEMES.glob("*.md"))}


def when(value, end_of_day=False):
    """A scheme date ("2026-12-09", or "2026-12-09T12:00:00+00:00") as an aware datetime. A date alone means the
    whole of that day in Ireland, so as a closing time it is 23:59:59 Irish time (never earlier than the page says)."""
    s = str(value)
    if "T" in s:
        return dt.datetime.fromisoformat(s)
    d = dt.date.fromisoformat(s)
    return dt.datetime.combine(d, dt.time(23, 59, 59) if end_of_day else dt.time(0, 0), IRL)


def status(s, now):
    """'opening soon', 'open' or 'closed' (or the scheme's own 'postponed'/'withdrawn')."""
    if s.get("status"):
        return s["status"]
    if s.get("opens") and now < when(s["opens"]):
        return "opening soon"
    return "open" if not s.get("closes") or now <= when(s["closes"], end_of_day=True) else "closed"


def problems_in(slug, s, today=None):
    """Plain-English problems with one scheme file; an empty list means it can be published."""
    today = today or dt.date.today()
    out = []
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug) or slug in RESERVED:
        out.append(f"file name '{slug}' must be lower-case words joined by hyphens, and not {sorted(RESERVED)}")
    out += [f"'{k}' is missing" for k in REQUIRED if s.get(k) in (None, "", {})]
    out += [f"'{k}' isn't a field this site knows (typo?)" for k in s if k not in REQUIRED + OPTIONAL]
    for k, v in s.items():
        if isinstance(v, str) and re.search(r"[<>]", v):
            out.append(f"'{k}' contains < or >; write plain text only")
    rents = s.get("rents") or {}
    if not isinstance(rents, dict):
        out.append("'rents' must list sizes and monthly rents, e.g. 1-bed: 1380")
    else:
        for size, rent in rents.items():
            if size not in SIZES:
                out.append(f"rent size '{size}' must be one of {', '.join(SIZES)}")
            if (not isinstance(rent, (int, float)) or isinstance(rent, bool) or not 200 <= rent <= 5000
                    or round(rent, 2) != rent):
                out.append(f"rent for {size} ({rent}) must be euro a month between 200 and 5000, like 1380 or 1346.59")
    if s.get("county") and s["county"] not in COUNTIES:
        out.append(f"county '{s['county']}' must be one of the 26 counties, written like 'Dublin'")
    if s.get("council") and s.get("county") == "Dublin" and s["council"] not in DUBLIN_COUNCILS:
        out.append(f"a Dublin scheme's council must be one of {sorted(DUBLIN_COUNCILS)} (it sets the income limit)")
    for k in ("apply_url", "source_url"):
        host = urllib.parse.urlsplit(str(s.get(k, ""))).netloc
        if s.get(k) and (not str(s[k]).startswith("https://") or not host.endswith(".ie")):
            out.append(f"'{k}' must be the landlord's own https:// page on an Irish (.ie) site")
    for k in ("opens", "closes"):
        v = s.get(k)
        if v in (None, ""):
            continue
        if not WHEN.match(str(v)):
            out.append(f"'{k}' must look like 2026-12-09 or \"2026-12-09T12:00:00+00:00\" (in quotes)")
            continue
        t = when(v)
        if "T" in str(v) and t.utcoffset() != t.astimezone(IRL).utcoffset():
            out.append(f"'{k}' has the wrong offset for Irish time on that date "
                       f"(should be {t.astimezone(IRL).strftime('%z')[:3]}:00)")
    if s.get("opens") and s.get("closes") and not out and when(s["opens"]) >= when(s["closes"], True):
        out.append("'opens' must be before 'closes'")
    for k in ("verified", "added"):
        v = s.get(k)
        if v and (not isinstance(v, dt.date) or v > today):
            out.append(f"'{k}' must be a date like 2026-12-07 (the day it was checked / added), not in the future")
    if s.get("rent_place") and s["rent_place"] not in rent_places():
        out.append(f"'rent_place' '{s['rent_place']}' isn't a place id in data/rent/rents.json (e.g. clondalkin-dublin-22)")
    if s.get("status") not in (None,) + STATUSES:
        out.append(f"'status' can only be {', '.join(STATUSES)} (open and closed normally come from the dates)")
    if s.get("homes") is not None and (not isinstance(s["homes"], int) or s["homes"] < 1):
        out.append("'homes' must be the number of homes, a whole number")
    return out


def check():
    bad = 0
    for path in sorted(SCHEMES.glob("*.md")):
        try:
            probs = problems_in(path.stem, front_matter(path))
        except Exception as e:  # unreadable YAML counts as a problem, never a silent pass
            probs = [f"can't be read: {e}"]
        for p in probs:
            print(f"::error file=_cost_rental/{path.name}::{path.name}: {p}")
        bad += bool(probs)
    print(f"Cost Rental: {len(list(SCHEMES.glob('*.md')))} scheme files checked, {bad} with problems.")
    return 1 if bad else 0


# ---------- the data the pages show (written before each Jekyll build) ----------

_RENTS = {}


def rents_data():
    if not _RENTS and RENTS.exists():
        _RENTS.update(json.loads(RENTS.read_text(encoding="utf-8")))
    return _RENTS


def rent_places():
    return {p["id"]: p for p in rents_data().get("places", [])}


def period_label(period):
    """'2025H2' → 'July–December 2025' (the rent tool's wording)."""
    return f"{'January–June' if period.endswith('H1') else 'July–December'} {period[:4]}"


def market_rent(place, size):
    """The RTB average monthly rent for new tenancies of this size in this place, from the latest half-year that has
    one (within the last year), as (rent, period); None if there's no figure (the RTB has no studio category)."""
    if not place or size == "studio":
        return None
    R = rents_data()
    series = R.get("rent", {}).get(place, {}).get(size.split("-")[0])
    if not series:
        return None
    for i in (-1, -2):
        if len(series) >= -i and series[i]:
            return round(series[i]), R["periods"][i]
    return None


def label(value, end_of_day=False):
    """'Wednesday 9 December 2026 at 12:00' in Irish time; just the day when the official page gives no time."""
    t = when(value, end_of_day).astimezone(IRL)
    return f"{t:%A} {t.day} {t:%B %Y}" + (f" at {t:%H:%M}" if "T" in str(value) else "")


def euro(n):
    """1375 → '1,375'; 1346.59 → '1,346.59' (cents only when the official rent has them)."""
    return f"{int(n):,}" if n == int(n) else f"{n:,.2f}"


def page_data(schemes, rules, now):
    cap = {True: rules["cap_dublin"], False: rules["cap_elsewhere"]}
    out, order = {}, {"open": [], "opening soon": [], "closed": [], "postponed": [], "withdrawn": []}
    for slug, s in schemes.items():
        dublin = s["council"] in DUBLIN_COUNCILS
        rows = []
        for size in SIZES:
            rent = s["rents"].get(size)
            if rent is None:
                continue
            least = Decimal(str(rent)) * 1200 / rules["afford_pct"]  # the least net income that passes the test
            row = {"size": size, "label": "Studio" if size == "studio" else size.replace("-", " "), "rent": euro(rent),
                   "min_net": int(least.to_integral_value(ROUND_CEILING))}
            row["over_cap"] = row["min_net"] > cap[dublin]  # no household under the limit passes a 35% test
            m = market_rent(s.get("rent_place"), size)
            if m:
                row.update(market=m[0], diff=round(m[0] - rent))
            rows.append(row)
        periods = {period_label(m[1]) for size in SIZES if s["rents"].get(size)
                   for m in [market_rent(s.get("rent_place"), size)] if m}
        st = status(s, now)
        order[st].append(slug)
        out[slug] = {
            "status": st, "dublin": dublin, "cap": cap[dublin], "rows": rows, "from": euro(min(s["rents"].values())),
            "sizes": ", ".join(r["label"] for r in rows),
            "opens_label": label(s["opens"]) if s.get("opens") else "",
            "closes_label": label(s["closes"], True) if s.get("closes") else "",
            "opens_ms": int(when(s["opens"]).timestamp() * 1000) if s.get("opens") else 0,
            "closes_ms": int(when(s["closes"], True).timestamp() * 1000) if s.get("closes") else 0,
            "market_place": rent_places().get(s.get("rent_place"), {}).get("name", "") if periods else "",
            "market_period": " and ".join(sorted(periods)),
        }
    order["open"].sort(key=lambda x: out[x]["closes_ms"] or 9e15)   # closing soonest first; no date given: last
    order["opening soon"].sort(key=lambda x: out[x]["opens_ms"])
    order["closed"].sort(key=lambda x: -out[x]["closes_ms"])        # most recently closed first
    return {"built": now.isoformat(), "schemes": out, "order": order,
            "counties": sorted({s["county"] for s in schemes.values()})}


def export():
    rules = json.loads(RULES.read_text(encoding="utf-8"))["cost_rental"]
    data = page_data(load_schemes(), rules, dt.datetime.now(dt.timezone.utc))
    BUILD.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Wrote {BUILD.relative_to(ROOT)}: " + ", ".join(f"{len(v)} {k}" for k, v in data["order"].items() if v))


# ---------- watching the official pages ----------

def changed_lines(old, new):
    """Lines added to and removed from a page's text (order kept, blank lines ignored)."""
    a, b = [x for x in old.splitlines() if x.strip()], [x for x in new.splitlines() if x.strip()]
    diff = list(difflib.ndiff(a, b))
    return [d[2:] for d in diff if d.startswith("+ ")], [d[2:] for d in diff if d.startswith("- ")]


def links_for(html, base, lines):
    """Links on the page whose text appears in the given lines: usually the new scheme's own page."""
    out = []
    for href, text in links(html):
        if len(text) > 3 and any(text in line for line in lines):
            url = urllib.parse.urljoin(base, href)
            if url not in out:
                out.append(url)
    return out[:10]


def robots_ok(url):
    parts = urllib.parse.urlsplit(url)
    st, _, body = fetch(f"{parts.scheme}://{parts.netloc}/robots.txt")
    if st != "ok":
        return True  # no robots.txt (or unreadable) means no rules to follow
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(body.splitlines())
    return rp.can_fetch("*", url)


def gh(method, path, payload=None):
    import site_health  # only needed when reporting to GitHub
    return site_health.gh(method, path, payload)


def open_issues(prefix):
    found, page = {}, 1
    while True:
        batch = gh("GET", f"/issues?state=open&per_page=100&page={page}")
        found.update({i["title"]: i["number"] for i in batch if "pull_request" not in i and i["title"].startswith(prefix)})
        if len(batch) < 100:
            return found
        page += 1


def report(title, body, live, existing):
    """Open the issue, or add a comment if it's already open. Without GitHub (a test run) only print it."""
    print(f"\n--- ISSUE: {title}\n{body}\n")
    if not live:
        return
    if title in existing:
        gh("POST", f"/issues/{existing[title]}/comments", {"body": body})
    else:
        gh("POST", "/issues", {"title": title, "body": body})


def watch():
    live = bool(os.environ.get("GITHUB_TOKEN")) and os.environ.get("GITHUB_REF_NAME") == "main"
    CACHE.mkdir(parents=True, exist_ok=True)
    state_file = CACHE / "state.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    now = dt.datetime.now(dt.timezone.utc)
    existing = open_issues("Cost Rental watch: ") if live else {}
    unreadable = []
    for src in yaml.safe_load(SETTINGS.read_text(encoding="utf-8"))["sources"]:
        if src.get("check") != "auto" or src["id"].startswith("_"):
            continue
        sid, url, st = src["id"], src["url"], state.setdefault(src["id"], {})
        if not robots_ok(url):
            unreadable.append(f"{src['name']} ({url}): its robots.txt now asks robots not to read this page. "
                              "Set its `check:` to `manual` in `_data/cost_rental.yml`.")
            continue
        status_, final, body = fetch(url)
        if status_ != "ok":
            st.setdefault("fail_since", now.isoformat())
            days = (now - dt.datetime.fromisoformat(st["fail_since"])).days
            print(f"{sid}: can't read ({body[:60]}), failing for {days} day(s)")
            if days >= FAIL_DAYS:
                unreadable.append(f"{src['name']} ({url}): {body[:80]}, for {days} days")
            continue
        st.pop("fail_since", None)
        text = main_text(body)
        new_hash, old_hash = fingerprint(text), st.get("hash")
        snap = CACHE / f"{sid}.txt"
        if old_hash and new_hash != old_hash and snap.exists():
            added, removed = changed_lines(snap.read_text(encoding="utf-8"), text)
            if added or removed:
                links = links_for(body, final, added)
                lines = "\n".join([f"+ {x[:200]}" for x in added[:25]] + [f"- {x[:200]}" for x in removed[:15]])
                report(f"Cost Rental watch: {src['name']} page changed",
                       f"**What happened:** the official Cost Rental page of **{src['name']}** changed: {url}\n\n"
                       f"**Changed lines** (+ new, − gone):\n```\n{lines}\n```\n"
                       + (f"**Links in the new lines:**\n" + "\n".join(f"- {u}" for u in links) + "\n\n" if links else "")
                       + "**What to do:** open the page. If it shows a new scheme, or a change to one on the site "
                       "(rent, dates, status), ask Claude: *\"Add or update the Cost Rental scheme from issue "
                       "#<this issue's number>\"*. Claude prepares the change; you check it against the official page "
                       "and tap **Merge**. If the change doesn't matter (wording, photos), just close this issue.\n\n"
                       f"Checked {now:%d %b %Y %H:%M} UTC · run log: {RUN_URL}", live, existing)
        print(f"{sid}: ok{' (changed)' if old_hash and new_hash != old_hash else ''}")
        st.update(hash=new_hash, ok_at=now.isoformat())
        snap.write_text(text, encoding="utf-8")
    since = dt.datetime.fromisoformat(state.get("_rebuild_checked", now.isoformat()))
    rebuild = rebuild_due(load_schemes(), since, now)
    state["_rebuild_checked"] = now.isoformat()
    state_file.write_text(json.dumps(state, indent=1))
    print(f"Rebuild the site for a scheme that opened or closed: {'yes' if rebuild else 'no'}")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as fh:
            fh.write(f"rebuild={'yes' if rebuild else 'no'}\n")

    title = "Cost Rental watch: some official pages can't be read"
    if unreadable and title in existing:
        print(f"Still unreadable (issue #{existing[title]} already open): {unreadable}")  # no comment 3 times a day
    elif unreadable:
        report(title, "**What broke:** the watcher couldn't read these official pages, so a new scheme on them "
               "wouldn't be noticed:\n" + "\n".join(f"- {u}" for u in unreadable) +
               "\n\n**Likely cause:** the site is down, moved the page, or now blocks automated visits.\n\n"
               "**How to fix it:** open each link. If the page moved, ask Claude to update its address in "
               "`_data/cost_rental.yml`. If it works in your browser, wait a day: short outages fix "
               f"themselves. This issue closes itself once every page reads again.\n\nRun log: {RUN_URL}", live, existing)
    elif live and title in existing:
        gh("POST", f"/issues/{existing[title]}/comments", {"body": f"Fixed: every page read fine ({RUN_URL})."})
        gh("PATCH", f"/issues/{existing[title]}", {"state": "closed"})
    return 0


def rebuild_due(schemes, since, now):
    """True if a scheme opened or closed since the last check: the site is then rebuilt once, so pages without
    JavaScript and the feed show the new status (pages with JavaScript update by themselves)."""
    return any(since < when(s[k], end) <= now for s in schemes.values()
               for k, end in (("opens", False), ("closes", True)) if s.get(k))


def fetch_print(urls):
    grep = urls[urls.index("--grep") + 1] if "--grep" in urls else ""  # show the raw HTML around a word, e.g. a link
    urls = [u for u in urls if u.startswith("https://")]
    for url in urls:
        if not robots_ok(url):
            print(f"\n===== {url} (robots.txt asks robots not to read it: skipped) =====")
            continue
        st, final, body = fetch(url)
        print(f"\n===== {url} ({st}) =====")
        if st != "ok":
            print(body)
            continue
        print(main_text(body)[:15000])
        for href, text in links(body):
            if text:
                print(f"LINK {text[:80]} -> {urllib.parse.urljoin(final, href)}")
        for m in re.finditer(re.escape(grep), body, re.I) if grep else ():
            print("HTML …" + re.sub(r"\s+", " ", body[max(0, m.start() - 300):m.end() + 100]) + "…")


# ---------- free alerts: Telegram channel, WhatsApp drafts ----------
#
# Events, each sent at most once (the key is scheme|event|added date, so a scheme listed again later, with a new
# `added` date, gets new alerts):
#   listed   a scheme open or opening soon was added in the last 3 days
#   opened   applications opened in the last day (only if it was announced while still "opening soon")
#   closing  applications close in 1 to 48 hours (only if it was announced more than a day before)
# Before sending, an event is saved as "pending" in docs/ireland-living/alerts-log.json and pushed; after sending it
# becomes "sent". A "pending" or "failed" one left by a run that stopped halfway is never resent automatically:
# an issue asks a person to look, because a resend could reach every follower twice.

DAY = dt.timedelta(days=1)


def due_events(schemes, data, log, now):
    done = {e["key"] for e in log}
    sent_at = {e["key"]: dt.datetime.fromisoformat(e["at"]) for e in log if e["state"] == "sent"}
    out = []
    for slug, s in schemes.items():
        st, added = data["schemes"][slug]["status"], s["added"]
        key = lambda ev: f"{slug}|{ev}|{added}"  # noqa: E731
        if key("listed") not in done:
            if st in ("open", "opening soon") and now - dt.datetime.combine(added, dt.time(0), IRL) < 3 * DAY:
                out.append((slug, "listed", key("listed")))
            continue
        announced = sent_at.get(key("listed"))
        if not announced or st != "open":
            continue
        if s.get("opens") and key("opened") not in done and announced < when(s["opens"]) <= now < when(s["opens"]) + DAY:
            out.append((slug, "opened", key("opened")))
        elif (s.get("closes") and key("closing") not in done and now - announced > DAY
              and when(s["closes"], True) - 2 * DAY <= now < when(s["closes"], True) - dt.timedelta(hours=1)):
            out.append((slug, "closing", key("closing")))
    return out


def message(event, s, b, url):
    """The alert text: only checked facts, and always the official route to apply."""
    head = {"listed": "New Cost Rental homes" if b["status"] == "open" else "Cost Rental homes opening soon",
            "opened": "Applications now open", "closing": "Closing soon"}[event]
    when_line = (f"Applications open {b['opens_label']}\n" if b["status"] == "opening soon" and b["opens_label"] else "") + \
        (f"Applications close {b['closes_label']} (Irish time)" if b["closes_label"] else "No closing date published yet")
    homes = f" ({s['homes']} home{'s' if s['homes'] != 1 else ''})" if s.get("homes") else ""
    where = "a Dublin council area" if b["dublin"] else "outside Dublin"
    return (f"{head}: {s['name']}, {s['place']}\n\n"
            f"Landlord: {s['provider']}\n"
            f"{b['sizes'][:1].upper()}{b['sizes'][1:]} from €{b['from']} a month{homes}\n"
            f"Income limit: €{b['cap']:,} net household income a year ({where})\n"
            f"{when_line}\n\n"
            f"Rents, the income you need and the official link to apply: {url}\n"
            "Independent guide. Apply only on the landlord's official page.")


def telegram(chat, text):
    """Post to a Telegram channel as its bot (an admin of the channel). Returns the message id. The token comes only
    from the TELEGRAM_BOT_TOKEN secret and is never printed."""
    import urllib.request
    token = os.environ["TELEGRAM_BOT_TOKEN"]
    body = json.dumps({"chat_id": chat, "text": text}).encode()
    for attempt in (1, 2):
        req = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendMessage", data=body,
                                     headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read())["result"]["message_id"]
        except urllib.error.HTTPError as e:
            info = json.loads(e.read() or "{}")
            wait = info.get("parameters", {}).get("retry_after")
            if e.code == 429 and wait and attempt == 1 and wait <= 60:  # Telegram asks us to slow down: do so once
                import time
                time.sleep(wait)
                continue
            raise RuntimeError(f"Telegram said {e.code}: {info.get('description', '')}") from None


def chat_of(link):
    """https://t.me/CostRentalIreland → @CostRentalIreland (the channel's public name)."""
    m = re.fullmatch(r"https://t\.me/([A-Za-z0-9_]{5,32})/?", link or "")
    return f"@{m.group(1)}" if m else ""


def save_log(log, why, live):
    ALERTS_LOG.write_text(json.dumps(log, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if not live:
        return
    import subprocess
    run = lambda *a: subprocess.run(a, check=True, cwd=ROOT)  # noqa: E731
    run("git", "add", str(ALERTS_LOG))
    run("git", "-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "-q", "-m", f"Cost Rental alerts: {why}")
    run("git", "pull", "-q", "--rebase", "origin", "main")
    run("git", "push", "-q", "origin", "HEAD:main")  # if this fails, the run stops before sending anything


def notify():
    live = bool(os.environ.get("GITHUB_TOKEN")) and os.environ.get("GITHUB_REF_NAME") == "main"
    alerts = yaml.safe_load(SETTINGS.read_text(encoding="utf-8")).get("alerts") or {}
    chat, whatsapp = chat_of(alerts.get("telegram")), bool(alerts.get("whatsapp"))
    if not chat and not whatsapp:
        print("Alerts: no Telegram or WhatsApp channel set in _data/cost_rental.yml yet, so nothing to send.")
        return 0
    if chat and not os.environ.get("TELEGRAM_BOT_TOKEN"):
        print("::error::The TELEGRAM_BOT_TOKEN secret is missing (GitHub → Settings → Secrets → Actions).")
        return 1
    now = dt.datetime.now(dt.timezone.utc)
    schemes = load_schemes()
    data = page_data(schemes, json.loads(RULES.read_text(encoding="utf-8"))["cost_rental"], now)
    log = json.loads(ALERTS_LOG.read_text(encoding="utf-8")) if ALERTS_LOG.exists() else []
    existing = open_issues("Cost Rental alerts: ") if live else {}
    stuck = [e for e in log if e["state"] in ("pending", "failed")]
    title = "Cost Rental alerts: an alert may not have gone out"
    if stuck and title not in existing:
        report(title, "**What happened:** the alert run stopped before it could confirm these alerts were sent:\n"
               + "\n".join(f"- `{e['key']}` ({e['state']}{': ' + e['error'] if e.get('error') else ''})" for e in stuck)
               + "\n\n**Why it isn't resent automatically:** if it did go out, resending would reach every follower twice."
               "\n\n**What to do:** look at the Telegram channel. If the post is there, or it's too late to matter, "
               "ask Claude to \"mark the stuck Cost Rental alerts as handled\". To send it again, ask Claude to \"resend "
               f"the stuck Cost Rental alert\".\n\nRun log: {RUN_URL}", live, existing)
    due = []
    for slug, event, key in due_events(schemes, data, log, now):
        url = f"{SITE}/cost-rental/{slug}/"
        st, _, body = fetch(url)
        if st != "ok" or schemes[slug]["name"] not in body.replace("&amp;", "&"):
            print(f"{key}: not live on the site yet ({st}), waiting for the next run")  # merged but not deployed yet
            continue
        due.append((slug, event, key, url))
    if not due:
        print("Alerts: nothing due.")
        return 0
    for slug, event, key, url in due:
        log.append({"key": key, "state": "pending", "at": now.isoformat()})
    save_log(log, f"sending {len(due)}", live)  # recorded before sending, so a crash can't cause a double post
    failed = 0
    for slug, event, key, url in due:
        entry = next(e for e in log if e["key"] == key)
        text = message(event, schemes[slug], data["schemes"][slug], url)
        print(f"\n--- {key}\n{text}")
        try:
            if chat and live:
                entry["telegram"] = telegram(chat, text)
            if whatsapp and live:
                gh("POST", "/issues", {"title": f"WhatsApp post: {schemes[slug]['name']} ({event})", "body":
                   "Copy this into the WhatsApp Channel (WhatsApp → **Updates** → your channel → paste → send), "
                   "then close this issue.\n\n```text\n" + text + "\n```"})
            entry.update(state="sent", at=dt.datetime.now(dt.timezone.utc).isoformat())
        except Exception as e:  # noqa: BLE001  (reported in the issue below, never retried blindly)
            entry.update(state="failed", error=str(e)[:200])
            failed += 1
    save_log(log, f"{len(due) - failed} sent" + (f", {failed} failed" if failed else ""), live)
    return 1 if failed else 0


def notify_test(chat):
    """A sample alert to a test channel, so the bot and channel can be checked without touching the public one."""
    now = dt.datetime.now(dt.timezone.utc)
    schemes = load_schemes()
    data = page_data(schemes, json.loads(RULES.read_text(encoding="utf-8"))["cost_rental"], now)
    slug = (data["order"]["open"] + data["order"]["opening soon"] + list(schemes))[0]
    text = "TEST (please ignore)\n\n" + message("listed", schemes[slug], data["schemes"][slug], f"{SITE}/cost-rental/{slug}/")
    print(f"Message {telegram(chat, text)} posted to {chat}:\n{text}")


# ---------- self-test ----------

def self_test():
    today = dt.date(2026, 12, 7)
    good = {"name": "The Crossings", "place": "Adamstown, Co. Dublin", "county": "Dublin",
            "council": "South Dublin County Council", "provider": "Land Development Agency",
            "rents": {"studio": 1024, "1-bed": 1380}, "opens": "2026-11-25", "closes": "2026-12-09T12:00:00+00:00",
            "apply_url": "https://lda.ie/x", "source_url": "https://lda.ie/homes/lda-cost-rental",
            "verified": dt.date(2026, 12, 7), "added": dt.date(2026, 12, 7),
            "title": "The Crossings, Adamstown: Cost Rental homes", "description": "Rents and closing date."}
    assert problems_in("the-crossings", good, today) == [], problems_in("the-crossings", good, today)
    def bad(**kw):
        return problems_in("the-crossings", {**good, **kw}, today)
    assert bad(rents={"1 bed": 1380}) and bad(rents={"1-bed": "€1,380"}) and bad(rents={"1-bed": 13800})
    assert bad(county="Co. Dublin") and bad(council="Dublin County Council")       # sets the income limit: must be exact
    assert bad(source_url="http://lda.ie/x") and bad(apply_url="https://example.com/apply")
    assert bad(closes="2026-12-09T12:00:00+01:00")                                  # December is GMT, not summer time
    assert not bad(closes="2027-06-09T12:00:00+01:00", opens="2027-06-01")          # June is summer time
    assert bad(opens="2026-12-10")                                                   # opens after it closes
    assert bad(verified=dt.date(2026, 12, 8)) and bad(name="<script>") and bad(status="open") and bad(colour="red")
    assert problems_in("eligibility", good, today) and problems_in("The Crossings", good, today)
    # status from the dates; a date-only close means the end of that day in Ireland
    utc = dt.timezone.utc
    assert status(good, dt.datetime(2026, 11, 24, 23, 0, tzinfo=utc)) == "opening soon"
    assert status(good, dt.datetime(2026, 12, 9, 11, 59, tzinfo=utc)) == "open"
    assert status(good, dt.datetime(2026, 12, 9, 12, 1, tzinfo=utc)) == "closed"
    day_only = {**good, "closes": "2027-06-09"}
    assert status(day_only, dt.datetime(2027, 6, 9, 22, 30, tzinfo=utc)) == "open"     # 23:30 Irish summer time
    assert status(day_only, dt.datetime(2027, 6, 9, 23, 1, tzinfo=utc)) == "closed"    # past midnight in Ireland
    assert status({**good, "status": "postponed"}, dt.datetime(2026, 12, 1, tzinfo=utc)) == "postponed"
    # rebuild once, at the first check after a scheme opens or closes
    s, t = {"x": good}, lambda d, h: dt.datetime(2026, 12, d, h, 11, tzinfo=utc)
    assert rebuild_due(s, t(9, 6), t(9, 12))                    # closed at 12:00, between these two checks
    assert not rebuild_due(s, t(9, 12), t(9, 18))               # already done at the previous check
    nov = lambda d, h: dt.datetime(2026, 11, d, h, 11, tzinfo=utc)
    assert rebuild_due(s, nov(24, 18), nov(25, 6))              # opened on 25 Nov (date only: 00:00 Irish time)
    assert not rebuild_due(s, nov(25, 6), nov(25, 12))
    assert not rebuild_due(s, t(9, 13), t(9, 13))
    # the data the pages show
    rules = {"cap_dublin": 66000, "cap_elsewhere": 59000, "afford_pct": 35}
    _RENTS.clear(); _RENTS.update({"periods": ["2025H1", "2025H2"], "places": [{"id": "lucan-dublin", "name": "Lucan, Dublin"}],
                                   "rent": {"lucan-dublin": {"1": [1900.4, 1950.6], "2": [2300, None]}}})
    d = page_data({"x": {**good, "rent_place": "lucan-dublin", "rents": {"studio": 1024, "1-bed": 1395, "2-bed": 1600}}},
                  rules, dt.datetime(2026, 12, 8, tzinfo=utc))
    x = d["schemes"]["x"]
    assert x["status"] == "open" and x["cap"] == 66000 and d["order"]["open"] == ["x"]
    assert [r["min_net"] for r in x["rows"]] == [35109, 47829, 54858]           # LDA's band for €1,395: from €47,829
    assert x["from"] == "1,024" and x["rows"][1]["rent"] == "1,395" and not x["rows"][2]["over_cap"]
    y = page_data({"y": {**good, "council": "Cork City Council", "county": "Cork", "rents": {"3-bed": 1739}}}, rules,
                  dt.datetime(2026, 12, 8, tzinfo=utc))["schemes"]["y"]
    assert y["cap"] == 59000 and y["rows"][0]["min_net"] == 59623 and y["rows"][0]["over_cap"]
    assert "market" not in x["rows"][0]                                          # no RTB figure for studios
    assert (x["rows"][1]["market"], x["rows"][1]["diff"]) == (1951, 556)
    assert x["rows"][2]["market"] == 2300                                        # latest half-year empty: the one before
    assert x["market_period"] == "January–June 2025 and July–December 2025" and x["market_place"] == "Lucan, Dublin"
    assert x["closes_label"] == "Wednesday 9 December 2026 at 12:00" and x["opens_label"] == "Wednesday 25 November 2026"
    assert label("2027-06-09T17:00:00+01:00") == "Wednesday 9 June 2027 at 17:00"
    assert problems_in("x", {**good, "rent_place": "lucan-dublin"}, today) == [] and bad(rent_place="lucan")
    assert bad(added=dt.date(2026, 12, 8)) and bad(added=None) and bad(status="open")
    # cents, and no closing date published yet (open until the page says otherwise, listed last)
    assert not bad(rents={"2-bed": 1346.59}) and bad(rents={"2-bed": 1346.591}) and bad(rents={"2-bed": True})
    no_close = {k: v for k, v in good.items() if k != "closes"}
    assert problems_in("x", no_close, today) == [] and status(no_close, dt.datetime(2030, 1, 1, tzinfo=utc)) == "open"
    d = page_data({"a": {**no_close, "rents": {"2-bed": 1346.59}}, "b": good}, rules, dt.datetime(2026, 12, 8, tzinfo=utc))
    assert d["order"]["open"] == ["b", "a"] and d["schemes"]["a"]["closes_label"] == ""
    assert d["schemes"]["a"]["rows"][0]["rent"] == "1,346.59" and d["schemes"]["a"]["rows"][0]["min_net"] == 46169
    # alerts: each event once, only recent, never resent after a pending/failed record
    sch = {"x": good}
    def due(now, log=()):
        return [e[1] for e in due_events(sch, page_data(sch, rules, now), list(log), now)]
    def sent(ev, at):
        return {"key": f"x|{ev}|2026-12-07", "state": "sent", "at": at.isoformat()}
    t7, t8 = dt.datetime(2026, 12, 7, 15, tzinfo=utc), dt.datetime(2026, 12, 8, 16, tzinfo=utc)
    assert due(t7) == ["listed"]                                                 # added on the 7th, open
    assert due(dt.datetime(2026, 12, 10, 1, tzinfo=utc)) == []                   # 3 days later: too old to announce
    assert due(t7, [{"key": "x|listed|2026-12-07", "state": "pending", "at": t7.isoformat()}]) == []  # never resent
    assert due(t8, [sent("listed", t7)]) == ["closing"]                          # closes 9 Dec 12:00: within 48 hours
    assert due(t8, [sent("listed", t7), sent("closing", t8)]) == []
    assert due(dt.datetime(2026, 12, 9, 11, 30, tzinfo=utc), [sent("listed", t7)]) == []   # under an hour left
    assert due(dt.datetime(2026, 12, 7, 20, tzinfo=utc), [sent("listed", t7)]) == []       # announced < a day ago
    soon = {**good, "opens": "2026-12-08T14:00:00+00:00"}
    sch = {"x": soon}
    assert due(t7) == ["listed"]                                                 # announced while opening soon
    assert due(dt.datetime(2026, 12, 8, 15, tzinfo=utc), [sent("listed", t7)]) == ["opened"]
    assert due(dt.datetime(2026, 12, 9, 15, tzinfo=utc), [sent("listed", t7)]) == []       # closed by then
    sch = {"x": {**good, "added": dt.date(2026, 11, 25)}}
    assert due(t7) == []                                                         # an old scheme: no alert burst
    b0 = page_data({"x": good}, rules, t7)["schemes"]["x"]
    msg = message("listed", good, b0, "https://malavnaik.com/cost-rental/x/")
    assert msg.startswith("New Cost Rental homes: The Crossings, Adamstown, Co. Dublin") and "€66,000" in msg
    assert "Applications close Wednesday 9 December 2026 at 12:00 (Irish time)" in msg and "official page" in msg
    assert chat_of("https://t.me/CostRentalIreland") == "@CostRentalIreland" and chat_of("") == ""
    assert chat_of("https://t.me/+AbCdEf123") == ""                              # an invite link isn't a channel name
    # change detection shows the new lines and the links in them
    added, removed = changed_lines("Schemes\nApplications closed\nOld Scheme\n", "Schemes\nApplications open\nNew Scheme\n")
    assert added == ["Applications open", "New Scheme"] and removed == ["Applications closed", "Old Scheme"]
    html = '<a href="/homes/new-scheme">New Scheme</a> <a class=x href=\'/about\'>About us</a> <a href=\'/x/y\'>New</a>'
    assert links_for(html, "https://lda.ie/homes/", added) == ["https://lda.ie/homes/new-scheme"]
    card = '<a href="/x/new-scheme-relets" class="cover" aria-label="New Scheme, Lucan"></a>'
    assert links(card) == [("/x/new-scheme-relets", "New Scheme, Lucan")]                   # a picture card's link
    print("cost_rental self-test passed")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "--self-test":
        self_test()
    elif cmd == "check":
        sys.exit(check())
    elif cmd == "export":
        export()
    elif cmd == "notify":
        sys.exit(notify())
    elif cmd == "notify-test":
        notify_test(sys.argv[2])
    elif cmd == "watch":
        sys.exit(watch())
    elif cmd == "fetch":
        fetch_print(sys.argv[2:])
    else:
        print(__doc__)
        sys.exit(2)
