"""Cost Rental schemes on malavnaik.com/cost-rental/: data checks and watching the official pages.

    python3 scripts/cost_rental.py --self-test     offline tests (run in every deploy)
    python3 scripts/cost_rental.py check           every scheme in _cost_rental/ is complete and sensible (every deploy)
    python3 scripts/cost_rental.py watch           3 times a day: did an official page change? (one issue per page)
    python3 scripts/cost_rental.py fetch URL ...   print a page's text and links, to add a scheme from GitHub's servers

A scheme is one file, _cost_rental/<name>.md, whose front matter holds only facts checked on the landlord's own
page (see docs/ireland-living/RUNBOOK.md for the fields). Nothing is published without a person checking it:
the watcher only opens an issue saying which official page changed and what changed on it.

The watcher keeps the last copy of each page in .cache/cost-rental/ (restored between runs by the workflow's
cache, never committed), because some landlords' terms forbid storing copies of their pages in public.
"""
import datetime as dt
import difflib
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
SCHEMES = ROOT / "_cost_rental"
SOURCES = ROOT / "_data/cost_rental.yml"
CACHE = ROOT / ".cache/cost-rental"
IRL = ZoneInfo("Europe/Dublin")
SITE = "https://malavnaik.com"
RUN_URL = f"{os.environ.get('GITHUB_SERVER_URL', '')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
DUBLIN_COUNCILS = {"Dublin City Council", "Dún Laoghaire-Rathdown County Council", "Fingal County Council",
                   "South Dublin County Council"}
SIZES = ("studio", "1-bed", "2-bed", "3-bed", "4-bed")
REQUIRED = ("name", "place", "county", "council", "provider", "rents", "closes", "apply_url", "source_url", "verified")
OPTIONAL = ("opens", "homes", "rent_place", "allocation_plan", "status", "history")
RESERVED = {"eligibility", "how-to-apply", "feed", "index"}  # page names already used under /cost-rental/
WHEN = re.compile(r"^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d)?$")  # a date, or a date and Irish time with offset
LINK_RE = re.compile(r"""<a\b[^>]*href=["']([^"'#]+)["'][^>]*>(.*?)</a>""", re.S | re.I)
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
    return "open" if now <= when(s["closes"], end_of_day=True) else "closed"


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
            if not isinstance(rent, int) or not 200 <= rent <= 5000:
                out.append(f"rent for {size} ({rent}) must be a whole number of euro a month between 200 and 5000")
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
    v = s.get("verified")
    if v and (not isinstance(v, dt.date) or v > today):
        out.append("'verified' must be the date you checked the official page, like 2026-12-07, and not in the future")
    if s.get("status") not in (None, "postponed", "withdrawn"):
        out.append("'status' can only be postponed or withdrawn (open/closed come from the dates)")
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


# ---------- watching the official pages ----------

def changed_lines(old, new):
    """Lines added to and removed from a page's text (order kept, blank lines ignored)."""
    a, b = [x for x in old.splitlines() if x.strip()], [x for x in new.splitlines() if x.strip()]
    diff = list(difflib.ndiff(a, b))
    return [d[2:] for d in diff if d.startswith("+ ")], [d[2:] for d in diff if d.startswith("- ")]


def links_for(html, base, lines):
    """Links on the page whose text appears in the given lines: usually the new scheme's own page."""
    out = []
    for href, text in LINK_RE.findall(html):
        text = re.sub(r"<[^>]+>|\s+", " ", text).strip()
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
    for src in yaml.safe_load(SOURCES.read_text(encoding="utf-8"))["sources"]:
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
        for href, text in LINK_RE.findall(body):
            text = re.sub(r"<[^>]+>|\s+", " ", text).strip()
            if text:
                print(f"LINK {text[:80]} -> {urllib.parse.urljoin(final, href)}")


# ---------- self-test ----------

def self_test():
    today = dt.date(2026, 12, 7)
    good = {"name": "The Crossings", "place": "Adamstown, Co. Dublin", "county": "Dublin",
            "council": "South Dublin County Council", "provider": "Land Development Agency",
            "rents": {"studio": 1024, "1-bed": 1380}, "opens": "2026-11-25", "closes": "2026-12-09T12:00:00+00:00",
            "apply_url": "https://lda.ie/x", "source_url": "https://lda.ie/homes/lda-cost-rental",
            "verified": dt.date(2026, 12, 7)}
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
    assert [p for p in problems_in("x", {k: v for k, v in good.items() if k != "closes"}, today) if "closes" in p]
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
    # change detection shows the new lines and the links in them
    added, removed = changed_lines("Schemes\nApplications closed\nOld Scheme\n", "Schemes\nApplications open\nNew Scheme\n")
    assert added == ["Applications open", "New Scheme"] and removed == ["Applications closed", "Old Scheme"]
    html = '<a href="/homes/new-scheme">New Scheme</a> <a class=x href=\'/about\'>About us</a> <a href=\'/x/y\'>New</a>'
    assert links_for(html, "https://lda.ie/homes/", added) == ["https://lda.ie/homes/new-scheme"]
    print("cost_rental self-test passed")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "--self-test":
        self_test()
    elif cmd == "check":
        sys.exit(check())
    elif cmd == "watch":
        sys.exit(watch())
    elif cmd == "fetch":
        fetch_print(sys.argv[2:])
    else:
        print(__doc__)
        sys.exit(2)
