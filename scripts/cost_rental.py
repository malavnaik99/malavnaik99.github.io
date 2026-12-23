"""Cost Rental schemes on malavnaik.com/cost-rental/: data checks and watching the official pages.

    python3 scripts/cost_rental.py --self-test     offline tests (run in every deploy)
    python3 scripts/cost_rental.py check           every scheme in _cost_rental/ is complete and sensible (every deploy)
    python3 scripts/cost_rental.py export          _data/cost_rental_build.json for the pages: status, Irish dates, rent
                                                   comparison (every deploy, after check; not committed)
    python3 scripts/cost_rental.py check-pages DIR the built pages in DIR agree with the scheme files (every deploy, after Jekyll)
    python3 scripts/cost_rental.py watch           several times a day: publish new and changed schemes from the national
                                                   listing; did any other official page change? (one issue per page)
    python3 scripts/cost_rental.py notify          after each check: free alerts for schemes on the live site
                                                   (Telegram channel post, plus an optional copy-paste issue), each sent once
    python3 scripts/cost_rental.py notify-test @x  post a sample alert to a test Telegram channel (nothing logged)
    python3 scripts/cost_rental.py fetch URL ...   print a page's text and links, to add a scheme from GitHub's servers
                                                   (add --grep WORD to also see the raw HTML around WORD)

A scheme is one file, _cost_rental/<name>.md, whose front matter holds only facts from its official page (see
docs/ireland-living/RUNBOOK.md for the fields). Schemes on the Housing Agency's national listing (LISTING) are
published and kept up to date by the watcher itself (files with `auto: true`; Malav chose this on 8 Dec 2026), but only
when every fact reads cleanly and agrees with the rest of the page: anything odd opens an issue instead. For every other
official page, the watcher only opens an issue saying what changed, and a person adds the scheme.

The watcher keeps the last copy of each page in .cache/cost-rental/ (restored between runs by the workflow's
cache, never committed), because some landlords' terms forbid storing copies of their pages in public.
"""
import datetime as dt
import difflib
import html as htmllib
from decimal import ROUND_CEILING, Decimal
import json
import os
import re
import sys
import unicodedata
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
LANDLORDS = ROOT / "_data/cost_rental_landlords.json"  # what each landlord asks for, from its own page
PROFILE_DAYS = 92  # after this long a person is asked to read a landlord's page again
ALERTS_LOG = ROOT / "docs/ireland-living/alerts-log.json"  # every alert ever sent: what makes each one go out once
SETTINGS = ROOT / "_data/cost_rental.yml"
READ = ROOT / "_data/cost_rental_read.json"  # when the robot first read the listing on the latest day it could: the page says so
LISTING = "https://newstarterhomes.ie/rent/"  # the Housing Agency's national listing: its schemes are published automatically
SCHEMES = ROOT / "_cost_rental"
CACHE = ROOT / ".cache/cost-rental"
IRL = ZoneInfo("Europe/Dublin")
SITE = "https://malavnaik.com"
RUN_URL = f"{os.environ.get('GITHUB_SERVER_URL', '')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
DUBLIN_COUNCILS = {"Dublin City Council", "Dún Laoghaire-Rathdown County Council", "Fingal County Council",
                   "South Dublin County Council"}
SIZES = ("studio", "1-bed", "2-bed", "3-bed", "4-bed")
REQUIRED = ("title", "description", "name", "place", "county", "provider", "rents", "apply_url", "source_url", "verified",
            "added")
OPTIONAL = ("opens", "closes", "homes", "rent_place", "allocation_plan", "note", "status", "history", "rents_from",
            "council", "auto", "seo_title", "status_note", "available", "ber")
LABELS = {"accepting_applications": "Accepting applications", "opening_soon": "Opening soon", "closed": "Closed",
          "fully_allocated": "Fully allocated", "verification_required": "Verification required",
          "temporarily_unavailable": "Temporarily unavailable"}  # every status a scheme can have, as the pages show it
STATUSES = ("closed", "fully_allocated", "temporarily_unavailable", "verification_required")  # the ones a file may set: never "accepting"
TRUST_DAYS = {True: 2, False: 7}  # how long a check supports "accepting": the robot's (`auto`) that day and the next, a person's 7 days
FEED_DAYS = 30  # a closed scheme leaves the RSS feed after this long
CASES = Path(__file__).resolve().parent / "cost_rental_cases.json"  # status examples that this file and assets/cost-rental.js must both pass
TITLE_MAX = 60 - len(" | Malav Naik")  # the site adds " | Malav Naik"; Google cuts titles off after about 60 characters
RESERVED = {"eligibility", "how-to-apply", "feed", "index"}  # page names already used under /cost-rental/
WHEN = re.compile(r"^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d)?$")  # a date, or a date and Irish time with offset
MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"
AVAILABLE = re.compile(rf"\bavailable (?:to let )?(?:from |in |at )?(immediately|(?:(?:early|mid|late)[ -]|the end of )?(?:{MONTHS})(?: 20\d\d)?)\b")
BER = re.compile(r"[A-G][1-3]?")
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
    return front_matter_of(path.read_text(encoding="utf-8"))


def front_matter_of(text):
    parts = text.split("---", 2)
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


def seen_open(s):
    """Was the scheme checked on or after the day applications opened? An announced opening isn't proof that it opened."""
    return not s.get("opens") or s["verified"] >= when(s["opens"]).astimezone(IRL).date()


def review_at(s):
    """The moment the site stops trusting "accepting applications": the closing time, or sooner when the last check gets too
    old (TRUST_DAYS). In the past already if nobody has checked since applications opened."""
    seen = when(s["verified"])
    if not seen_open(s):
        return seen
    fresh = seen + dt.timedelta(days=TRUST_DAYS[bool(s.get("auto"))])
    return min(fresh, when(s["closes"], end_of_day=True)) if s.get("closes") else fresh


def status(s, now):
    """One of LABELS, worked out from the file's evidence, so "accepting" can't outlive it. `status:` in the file wins, except
    that "verification_required" becomes "closed" once a published closing date has passed. schemeStatus() in
    assets/cost-rental.js has the same rules, and both are tested on CASES."""
    ended = bool(s.get("closes")) and now > when(s["closes"], end_of_day=True)
    if s.get("status"):
        return "closed" if ended and s["status"] == "verification_required" else s["status"]
    if s.get("opens") and now < when(s["opens"]):
        return "opening_soon"
    return "closed" if ended else "accepting_applications" if now <= review_at(s) else "verification_required"


def over(s, now):
    return status(s, now) in ("closed", "fully_allocated")


def why(s):
    """Why a scheme needs checking, in one sentence (its own status_note first)."""
    if s.get("status_note"):
        return s["status_note"]
    if not seen_open(s):
        return f"Nobody has confirmed that applications opened on {label(s['opens'])}. Check the landlord's page."
    return (f"Nobody has confirmed since {s['verified'].day} {s['verified']:%B %Y} that this scheme is still taking applications. "
            "Ask the landlord before you rely on it.")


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
        out.append(f"a Dublin scheme's council must be one of {sorted(DUBLIN_COUNCILS)}, or left out")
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
        out.append(f"'status' can only be {', '.join(STATUSES)} (accepting and closed normally come from the dates)")
    if s.get("homes") is not None and (not isinstance(s["homes"], int) or s["homes"] < 1):
        out.append("'homes' must be the number of homes, a whole number")
    if s.get("available") and not AVAILABLE.fullmatch(f"available {s['available']}"):
        out.append("'available' must read like: immediately, early January, from late February 2027")
    if s.get("ber") and not BER.fullmatch(str(s["ber"])):
        out.append("'ber' must be a rating like A2")
    return out


def duplicates(schemes, now):
    """{slug: problem} for schemes listed twice at once: the same official page in two files that aren't closed."""
    seen, out = {}, {}
    for slug, s in schemes.items():
        if over(s, now):
            continue  # an old round and its re-let may share a page
        first = seen.setdefault(s["source_url"], slug)
        if first != slug:
            out[slug] = f"same 'source_url' as {first}.md, which is also current: one scheme is listed twice"
    return out


HOUSEHOLD = re.compile(r"(1|2|3|4|n2|C|C\+1|C\+2)(?::(\d)-(\d?))?")  # who a home size suits (see the note in LANDLORDS)


def landlords():
    return json.loads(LANDLORDS.read_text(encoding="utf-8"))


def landlord_of(provider, profiles):
    """The profile of a scheme's landlord (its `provider`), or None when there isn't one."""
    name = norm(unicodedata.normalize("NFKD", provider).encode("ascii", "ignore").decode())
    return next((p for p in profiles if p["match"] in name), None)


def household_words(token):
    """'C:1-2' → 'a couple with 1 or 2 children'"""
    who, low, high = HOUSEHOLD.fullmatch(token).groups()
    base = {"1": "a lone parent" if low else "one person", "C": "a couple", "n2": "two adults", "2": "two adults", "3": "three adults",
            "4": "four adults", "C+1": "a couple and one adult", "C+2": "a couple and two adults"}[who]
    if not low:
        return base
    kids = f"{low} or more" if not high else low if low == high else f"{low} or {high}" if int(high) == int(low) + 1 else f"{low} to {high}"
    return f"{base} with {kids} child{'' if kids == '1' else 'ren'}"


def landlord_problems(data, today=None):
    today, out, seen = today or dt.date.today(), [], set()
    for p in data["landlords"]:
        who = p.get("name") or p.get("id")
        if p["id"] in seen or not re.fullmatch(r"[a-z]+", p["id"]) or p["match"] != norm(p["match"]):
            out.append(f"{who}: its id must be new and lower-case, and `match` lower-case letters only")
        seen.add(p["id"])
        if not re.match(r"https://[^/]+\.ie/", p["url"]):
            out.append(f"{who}: `url` must be the landlord's own https:// page on an Irish (.ie) site")
        if p["checked"] and dt.date.fromisoformat(p["checked"]) > today or not p["checked"] and not p.get("source"):
            out.append(f"{who}: `checked` must be the day its page was read; if nobody has, say where the facts come from in `source`")
        out += [f"{who}: '{k}' is missing" for k in ("time", "when", "apply", "rent") if not p.get(k)]
        if p["pct"] is not None and not 20 <= p["pct"] <= 60:
            out.append(f"{who}: `pct` must be a percentage of net income, like 35")
        out += [f"{who}: home size '{z}: {t}' can't be read" for z, ts in (p["sizes"] or {}).items() for t in ts
                if z not in SIZES or not HOUSEHOLD.fullmatch(t)]
        ids = [d["id"] for d in p["docs"]]
        if len(ids) != len(set(ids)) or set(ids) & set(p["skip"]):
            out.append(f"{who}: a document is listed twice, or both listed and skipped")
    return out


def check():
    bad, good = 0, {}
    for p in landlord_problems(landlords()):
        print(f"::error file=_data/{LANDLORDS.name}::{p}")
        bad += 1
    for path in sorted(SCHEMES.glob("*.md")):  # the file name is the scheme's id, so two can't share one
        try:
            s = front_matter(path)
            probs = problems_in(path.stem, s)
            if not probs:
                good[path.stem] = s
                probs = [v for k, v in duplicates(good, dt.datetime.now(dt.timezone.utc)).items() if k == path.stem]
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


def short(value, end_of_day=False):
    """'9 December at 12:00': for the sentences at the top, short enough that "today at 12:00" takes the same room."""
    t = when(value, end_of_day).astimezone(IRL)
    return f"{t.day} {t:%B}" + (f" at {t:%H:%M}" if "T" in str(value) else "")


def euro(n):
    """1375 → '1,375'; 1346.59 → '1,346.59' (cents only when the official rent has them)."""
    return f"{int(n):,}" if n == int(n) else f"{n:,.2f}"


def price(s, rent=None):
    """"€1,612.31" for one rent; "From €1,024" when homes differ or the landlord gives starting prices."""
    rents = set(s["rents"].values())
    return ("From " if s.get("rents_from") or len(rents) > 1 else "") + f"€{euro(min(rents))}"


def answer(schemes, out, lists):
    """The page's first sentence and the next, as (bold, plain). answerText() in assets/cost-rental.js says the same, with
    "today" and "tomorrow"."""
    n = len(lists["open"])
    first = lambda slugs, k: next((x for x in slugs if out[x][k + "_ms"]), None)  # noqa: E731
    if not n:
        nxt, last = first(lists["soon"], "opens"), first(lists["closed"], "closes")
        return ["No scheme we know of is taking applications right now.",
                f"{schemes[nxt]['name']} opens on {out[nxt]['opens_short']}." if nxt
                else f"{schemes[last]['name']} was the last to close, on {out[last]['closes_short']}." if last else ""]
    nxt = first(lists["open"], "closes")
    if n == 1:
        return ["1 scheme is taking applications.", f"It closes on {out[nxt]['closes_short']}." if nxt else "The landlord gives no closing date."]
    return [f"{n} schemes are taking applications.", f"The next to close is {schemes[nxt]['name']}, on {out[nxt]['closes_short']}." if nxt else ""]


def guides(data, docs):
    """The landlords as the pages show them: who each home size suits in words, and the full list of papers."""
    words = lambda g: [[z.replace("-", " "), "; ".join(household_words(t) for t in g["sizes"][z])] for z in SIZES if z in (g["sizes"] or {})]  # noqa: E731
    out = []
    for p in sorted(data["landlords"], key=lambda p: norm(p["name"])):
        own = {d["id"]: d for d in p["docs"]}
        core = [own.pop(d["id"], d) for d in docs if d["id"] not in p["skip"]]
        out.append({**p, "size_words": words(p), "docs": core + [d for d in p["docs"] if d["id"] in own]})
    return {"usual": {**data["usual"], "size_words": words(data["usual"])}, "landlords": out,
            "js": {"usual": {"sizes": data["usual"]["sizes"]}, "landlords": [{k: p[k] for k in ("id", "name", "sizes", "pct", "firm")} for p in out]}}  # all the browser needs


def page_data(schemes, rules, now):
    cap = {True: rules["cap_dublin"], False: rules["cap_elsewhere"]}
    profiles, out, order = landlords()["landlords"], {}, {k: [] for k in LABELS}
    lowest = {"dublin": {}, "elsewhere": {}}  # the lowest rent listed here for each home size
    links_to = {}  # apply link → the developments it serves: more than one means it's the landlord's general page
    for s in schemes.values():
        links_to.setdefault(s["apply_url"], set()).add(norm(s["name"]))
    for slug, s in schemes.items():
        dublin = s["county"] == "Dublin"  # County Dublin is exactly the four Dublin council areas of the €66,000 limit
        rows, who = [], landlord_of(s["provider"], profiles) or {}
        pct = who.get("pct") or rules["afford_pct"]
        for size in SIZES:
            rent = s["rents"].get(size)
            if rent is None:
                continue
            low = lowest["dublin" if dublin else "elsewhere"]
            low[size] = min(low.get(size, rent), rent)
            least = Decimal(str(rent)) * 1200 / pct  # the least net income that passes the test
            row = {"size": size, "label": size.replace("-", " "), "rent": euro(rent),
                   "min_net": int(least.to_integral_value(ROUND_CEILING))}
            row["over_cap"] = row["min_net"] > cap[dublin]  # no household under the limit passes this test
            m = market_rent(s.get("rent_place"), size)
            if m:
                row.update(market=m[0], diff=round(m[0] - rent))
            rows.append(row)
        periods = {period_label(m[1]) for size in SIZES if s["rents"].get(size)
                   for m in [market_rent(s.get("rent_place"), size)] if m}
        st = status(s, now)
        order[st].append(slug)
        out[slug] = {
            "status": st, "status_label": LABELS[st], "why": why(s), "until_ms": int(review_at(s).timestamp() * 1000), "dublin": dublin, "cap": cap[dublin], "rows": rows, "landlord": who.get("id", ""), "pct": pct, "price": price(s), "least": min(s["rents"].values()),
            "apply_host": urllib.parse.urlsplit(s["apply_url"]).netloc.removeprefix("www."), "general": len(links_to[s["apply_url"]]) > 1,
            "sizes": ", ".join(r["label"] for r in rows),
            "opens_label": label(s["opens"]) if s.get("opens") else "", "opens_short": short(s["opens"]) if s.get("opens") else "",
            "closes_short": short(s["closes"], True) if s.get("closes") else "",
            "closes_label": label(s["closes"], True) if s.get("closes") else "",
            "opens_ms": int(when(s["opens"]).timestamp() * 1000) if s.get("opens") else 0,
            "closes_ms": int(when(s["closes"], True).timestamp() * 1000) if s.get("closes") else 0,
            "market_place": rent_places().get(s.get("rent_place"), {}).get("name", "") if periods else "",
            "market_period": " and ".join(sorted(periods)),
        }
    order["accepting_applications"].sort(key=lambda x: out[x]["closes_ms"] or 9e15)   # closing soonest first; no date given: last
    order["opening_soon"].sort(key=lambda x: out[x]["opens_ms"])
    order["closed"].sort(key=lambda x: -out[x]["closes_ms"])        # most recently closed first
    lists = {"open": order["accepting_applications"], "soon": order["opening_soon"],  # the lists on /cost-rental/
             "check": order["verification_required"], "paused": order["temporarily_unavailable"],
             "closed": sorted(order["closed"] + order["fully_allocated"], key=lambda x: -out[x]["closes_ms"])}
    current = [x for k in lists if k != "closed" for x in lists[k]]
    read = json.loads(READ.read_text(encoding="utf-8"))["listing"] if READ.exists() else ""
    return {"built": now.isoformat(), "schemes": out, "order": order, "lists": lists, "total": len(out),
            "feed": feed_items(schemes, out, now), "lowest": lowest, "answer": answer(schemes, out, lists),
            "read_ms": int(dt.datetime.fromisoformat(read).timestamp() * 1000) if read else 0, "read_label": short(read) if read else "",
            "counties": sorted({schemes[x]["county"] for x in current}),  # only what can be filtered: not the closed ones
            "sizes": [z for z in SIZES if any(z in schemes[x]["rents"] for x in current)]}


def feed_items(schemes, out, now):
    """The RSS entries, newest first. Each title starts with the scheme's status now. A scheme gets a new entry when it is
    listed, reopens, opens, or its closing date changes; it leaves the feed FEED_DAYS after closing. An entry's id never
    changes, so feed readers don't show it twice."""
    items = []
    for slug, s in schemes.items():
        b, done = out[slug], over(s, now)
        if done and now > (when(s["closes"], True) if s.get("closes") else when(s["verified"])) + dt.timedelta(days=FEED_DAYS):
            continue
        history = s.get("history") or []
        reopened = any(h["change"].startswith(REOPENED) and h["date"] == s["added"] for h in history)
        news = [(s["added"], f"#reopened-{s['added']}" if reopened else "", " (reopened)" if reopened else "")]
        if not done:
            news += [(h["date"], f"#closing-date-{h['date']}", " (closing date changed)") for h in history
                     if "closing date" in h["change"].lower() and h["date"] >= s["added"]]
            opened = when(s["opens"]).astimezone(IRL).date() if s.get("opens") else s["added"]
            if b["status"] == "accepting_applications" and opened > s["added"]:
                news.append((opened, f"#opened-{opened}", " (now open)"))
        items += [{"slug": slug, "date": str(day), "id": mark,
                   "title": f"{b['status_label']}: {s['name']}, {s['place']}, {b['sizes']}, {b['price'][:1].lower() + b['price'][1:]} a month{what}"}
                  for day, mark, what in news]
    return sorted(items, key=lambda i: i["date"], reverse=True)


def export():
    rules = json.loads(RULES.read_text(encoding="utf-8"))["cost_rental"]
    data = page_data(load_schemes(), rules, dt.datetime.now(dt.timezone.utc))
    data["guides"] = guides(landlords(), yaml.safe_load((ROOT / "_data/cost_rental_docs.yml").read_text(encoding="utf-8")))
    BUILD.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Wrote {BUILD.relative_to(ROOT)}: " + ", ".join(f"{len(v)} {k}" for k, v in data["order"].items() if v))


def page_problems(html, data):
    """Does the built /cost-rental/ page agree with the data? The answer, counts, cards and links, in plain English."""
    out = []
    said = {k: int(n) for k, n in re.findall(r'data-count="(\w+)">(\d+)<', html)}
    for key, slugs in data["lists"].items():
        cards = re.findall(r'data-slug="([^"]+)"', html.split(f'data-list="{key}"', 1)[-1].split("data-list=", 1)[0])
        if cards != slugs:
            out.append(f"list '{key}': the page shows {cards}, but the scheme files say {slugs}")
        if said.get(key) != len(slugs):
            out.append(f"count '{key}': the page says {said.get(key)}, but there are {len(slugs)} schemes")
    answer = re.search(r"data-answer>(.*?)</p>", html, re.S)
    text = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", "", answer.group(1)))).strip() if answer else ""
    if text != " ".join(data["answer"]).strip():
        out.append(f"the answer at the top says {text!r}, but the scheme files say {' '.join(data['answer'])!r}")
    for slug in data["schemes"]:
        card = html.split(f'data-slug="{slug}"', 1)[-1].split("data-slug=", 1)[0]
        if not re.search(r'data-official href="https://[^/"]+\.ie[/"]', card):
            out.append(f"{slug}: its card has no link to the official .ie page")
        if data["schemes"][slug]["status_label"] not in card or "data-proof" not in card:
            out.append(f"{slug}: its card doesn't show its status and the day it was last checked")
    return out


def warning_problems(where, html, status_):
    """The "Nobody has confirmed…" warning is page text only on a scheme that needs checking: hidden text is still read by
    search engines and AI tools. (While it waits in data-text it isn't page text.)"""
    there = "Nobody has confirmed" in re.sub(r'data-text="[^"]*"', "", html)
    return [f"{where}: warns that nobody has confirmed it, but its status is {status_}"] if there and status_ != "verification_required" else []


def feed_problems(xml, data):
    titles = [htmllib.unescape(t) for t in re.findall(r"<item>\s*<title>(.*?)</title>", xml, re.S)]
    return [] if titles == [i["title"] for i in data["feed"]] else ["the RSS feed's entries don't match the scheme files"]


def check_pages(site):
    data = json.loads(BUILD.read_text(encoding="utf-8"))
    page = (site / "cost-rental/index.html").read_text(encoding="utf-8")
    probs = page_problems(page, data)
    for slug, b in data["schemes"].items():
        card = page.split(f'data-slug="{slug}"', 1)[-1].split("data-slug=", 1)[0]
        own = (site / f"cost-rental/{slug}/index.html").read_text(encoding="utf-8")
        probs += warning_problems(f"{slug}, its card", card, b["status"]) + warning_problems(f"{slug}, its page", own, b["status"])
    probs += feed_problems((site / "cost-rental/feed.xml").read_text(encoding="utf-8"), data)
    guides = (site / "ireland-guides/index.html").read_text(encoding="utf-8")
    n = re.search(r'data-closes="[^"]*">(\d+)<', guides)
    if not n or int(n.group(1)) != len(data["lists"]["open"]):
        probs.append(f"/ireland-guides/ says {n and n.group(1)} schemes, but {len(data['lists']['open'])} are accepting applications")
    for p in probs:
        print(f"::error::Cost Rental page: {p}")
    print(f"Cost Rental pages: {data['total']} schemes, {len(probs)} contradictions.")
    return 1 if probs else 0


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


BOT_CHECK = re.compile(r"(?i)one moment, please|verify(ing)? (that )?you are (a )?human|request is being verified")


def is_bot_check(text):
    """True for a "One moment, please..." page: the site didn't answer the robot, so nothing on the page has changed."""
    return len(text) < 600 and bool(BOT_CHECK.search(text))


def pages_to_watch(settings, schemes, now):
    """The official pages in _data/cost_rental.yml, plus the own page of every hand-added scheme that isn't closed: the
    robot never edits those files, so a new closing date there has to reach a person."""
    own = [{"id": f"scheme-{slug}", "name": s["name"], "url": s["source_url"], "check": "auto"} for slug, s in schemes.items()
           if not s.get("auto") and not over(s, now)]
    return settings["sources"] + own


def still_the_same(slug, s, since, now):
    """A hand-added scheme whose official page still reads exactly as it did when a person checked it: that counts as a
    check, so return its file's text with "last checked" moved on to today. None if it doesn't count: checked today already,
    the page changed after that person's check (`since` is when the robot first saw this version), its status was set by
    hand, or nobody has looked since applications opened."""
    today = now.astimezone(IRL).date()
    if (s["verified"] >= today or s.get("status") or over(s, now) or not seen_open(s)
            or dt.datetime.fromisoformat(since).astimezone(IRL).date() > s["verified"] + dt.timedelta(days=1)):
        return None
    return re.sub(r"(?m)^verified: .*$", f"verified: {today}", (SCHEMES / f"{slug}.md").read_text(encoding="utf-8"), count=1)


def watch():
    live = bool(os.environ.get("GITHUB_TOKEN")) and os.environ.get("GITHUB_REF_NAME") == "main"
    CACHE.mkdir(parents=True, exist_ok=True)
    state_file = CACHE / "state.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    now = dt.datetime.now(dt.timezone.utc)
    existing = open_issues("Cost Rental watch: ") if live else {}
    settings = yaml.safe_load(SETTINGS.read_text(encoding="utf-8"))
    auto = settings.get("auto_publish") is True
    unreadable, written, not_published = [], [], []
    schemes = load_schemes()
    for src in pages_to_watch(settings, schemes, now):
        if src.get("check") != "auto" or src["id"].startswith("_"):
            continue
        sid, url, st = src["id"], src["url"], state.setdefault(src["id"], {})
        if not robots_ok(url):
            unreadable.append(f"{src['name']} ({url}): its robots.txt now asks robots not to read this page. "
                              "Set its `check:` to `manual` in `_data/cost_rental.yml`.")
            continue
        status_, final, body = fetch(url)
        if status_ == "ok" and is_bot_check(main_text(body)):
            status_, body = "error", "a robot check instead of the page"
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
        if auto and url == LISTING:  # published straight from the page, so no "page changed" issue to act on
            try:
                got, not_published = publish(body, now, live)
                written += got
                if not READ.exists() or dt.datetime.fromisoformat(json.loads(READ.read_text(encoding="utf-8"))["listing"]).astimezone(IRL).date() < now.astimezone(IRL).date():
                    if live:  # once a day, so the page can say when it was last read
                        READ.write_text(json.dumps({"listing": now.astimezone(IRL).isoformat(timespec="minutes")}) + "\n", encoding="utf-8")
                    written.append(READ)
            except ValueError as e:
                not_published = [f"The listing itself ({url}): {e}"]
        elif old_hash and new_hash != old_hash and snap.exists():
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
                       "and tap **Merge**. If a rule changed (an income limit, who can apply, a deadline, the documents), ask "
                       "Claude: *\"Check the Cost Rental rules on the site against issue #<this issue's number>\"*. "
                       "If the change doesn't matter (wording, photos), just close this issue.\n\n"
                       f"Checked {now:%d %b %Y %H:%M} UTC · run log: {RUN_URL}", live, existing)
        print(f"{sid}: ok{' (changed)' if old_hash and new_hash != old_hash else ''}")
        if new_hash != old_hash or "since" not in st:
            st["since"] = now.isoformat()  # when this version of the page was first seen
        elif sid.startswith("scheme-") and (text_ := still_the_same(sid[7:], schemes[sid[7:]], st["since"], now)):
            if live:
                (SCHEMES / f"{sid[7:]}.md").write_text(text_, encoding="utf-8")
            written.append(SCHEMES / f"{sid[7:]}.md")
            print(f"Checked again, its page hasn't changed: _cost_rental/{sid[7:]}.md")
        st.update(hash=new_hash, ok_at=now.isoformat())
        snap.write_text(text, encoding="utf-8")
    if written and live:
        n = len([w for w in written if w != READ])
        commit(written, f"Cost Rental: {n} scheme{'s' if n > 1 else ''} published, updated or checked again on the official page"
               if n else "Cost Rental: official listing read, nothing new")
    since = dt.datetime.fromisoformat(state.get("_rebuild_checked", now.isoformat()))
    rebuild = rebuild_due(load_schemes(), since, now) or bool(written)
    state["_rebuild_checked"] = now.isoformat()
    state_file.write_text(json.dumps(state, indent=1))
    print(f"Rebuild the site for a new, changed, opened or closed scheme: {'yes' if rebuild else 'no'}")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as fh:
            fh.write(f"rebuild={'yes' if rebuild else 'no'}\n")

    to_check = [f"{s['name']}, {s['place']}: {s['source_url']} (last checked {s['verified']})" for s in load_schemes().values()
                if status(s, now) == "verification_required"]
    standing("Cost Rental watch: some schemes need checking by a person", to_check,
             "**What happened:** neither the robot nor a person has confirmed lately that these schemes are taking applications:\n"
             + "\n".join(f"- {u}" for u in to_check) +
             "\n\n**The site is safe:** they're shown as \"Verification required\", not as open.\n\n**What to do:** open each link, "
             "then tell Claude what it says: *\"(scheme) closes on (date)\"*, *\"is closed\"* or *\"is still open, no date\"*. "
             "If it's a scheme the robot looks after, it also tries again on every run. "
             f"This issue closes itself once every scheme is confirmed or closed.\n\nRun log: {RUN_URL}", live, existing)

    old = [f"{p['name']}: {p['url']} (last read {p['checked']})" for p in landlords()["landlords"]
           if p["checked"] and (now.date() - dt.date.fromisoformat(p["checked"])).days > PROFILE_DAYS]
    standing("Cost Rental watch: landlord rules need reading again", old,
             "**What happened:** it's over three months since anyone checked what these landlords ask for:\n"
             + "\n".join(f"- {u}" for u in old) +
             "\n\n**The site still works**, but a deadline or a document may have changed.\n\n**What to do:** paste this issue into Claude "
             "Code: *\"Read these landlords' pages again and update their profiles\"*. If a page refuses robots, open it yourself and send "
             f"Claude a screenshot. This issue closes itself once every page has been read again.\n\nRun log: {RUN_URL}", live, existing)

    standing("Cost Rental watch: some official pages can't be read", unreadable,
             "**What broke:** the watcher couldn't read these official pages, so a new scheme on them "
             "wouldn't be noticed:\n" + "\n".join(f"- {u}" for u in unreadable) +
             "\n\n**Likely cause:** the site is down, moved the page, or now blocks automated visits.\n\n"
             "**How to fix it:** open each link. If the page moved, ask Claude to update its address in "
             "`_data/cost_rental.yml`. If it works in your browser, wait a day: short outages fix "
             f"themselves. This issue closes itself once every page reads again.\n\nRun log: {RUN_URL}", live, existing)
    standing("Cost Rental watch: some schemes couldn't be published automatically", not_published,
             "**What happened:** these schemes are on the official listing, but the robot didn't put them on the site "
             "(or didn't update them), because a fact was missing or didn't agree with the rest of the page:\n"
             + "\n".join(f"- {u}" for u in not_published) +
             "\n\n**The site is fine:** nothing uncertain was published.\n\n**What to do:** paste this issue into "
             "Claude Code: *\"Add these Cost Rental schemes by hand\"*. If a scheme no longer matters (it closes soon), "
             "do nothing. This issue closes itself once every scheme on the listing reads cleanly or is on the site."
             f"\n\nRun log: {RUN_URL}", live, existing)
    return 0


def standing(title, items, body, live, existing):
    """One issue for a problem that lasts: opened once (no comment on every run), closed by itself when it's gone."""
    if items and title in existing:
        print(f"Still the case (issue #{existing[title]} already open): {items}")
    elif items:
        report(title, body, live, existing)
    elif live and title in existing:
        gh("POST", f"/issues/{existing[title]}/comments", {"body": f"Fixed: all clear on this run ({RUN_URL})."})
        gh("PATCH", f"/issues/{existing[title]}", {"state": "closed"})


def rebuild_due(schemes, since, now):
    """True if a scheme's status changed since the last check: the site is then rebuilt once, so pages without
    JavaScript and the feed show the new one (pages with JavaScript update by themselves)."""
    return any(status(s, since) != status(s, now) for s in schemes.values())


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


# ---------- publishing straight from the national listing (LISTING) ----------
#
# Only facts are taken (name, place, landlord, rents, homes, closing date, links), never the page's own text. A new
# scheme is published only if it reads cleanly: every home in the table has a size and a rent, the cheapest rent
# matches "Starting From", the sizes match "Bedrooms", the homes add up to "Availability", and the file passes the same
# check as every deploy. Otherwise one issue lists it, and a person adds it by hand (a hand-made file is never touched).
# A closed scheme that the listing shows as open again is never skipped in silence: the robot reopens its own file, adds a
# new file beside a hand-made one when there's a later closing date, and otherwise opens the issue.

REOPENED = "Applications reopened"  # how the change line of a new round starts (the feed looks for it)

SIZE_RE = re.compile(r"(?i)\b(?:(studio)|(one|two|three|four|[1-4])[\s-]*bed)")
HEAD_RE = re.compile(r"(?i)^(property type|number of homes|size|ber|cost rent|.*reduction|.*open market)")
EURO_RE = re.compile(r"€\s?(\d{1,3}(?:,\d{3})+|\d+)(\.\d\d)?")
WORDS = {"one": "1", "two": "2", "three": "3", "four": "4"}
TRACKED = {"place": "location", "provider": "landlord", "rents": "rents", "rents_from": "rents", "homes": "number of homes",
           "closes": "closing date", "apply_url": "link to apply", "available": "move-in date", "ber": "energy rating"}  # what an update may change, in plain words


def text_lines(html):
    return [x for x in main_text(html).splitlines() if x.strip()]


def link_urls(html, base, text):
    """Addresses of the links whose text is exactly `text` (e.g. 'Read More'), in page order, without repeats."""
    out = []
    for href, t in links(html):
        url = urllib.parse.urljoin(base, href)
        if htmllib.unescape(t).replace("\xa0", " ").strip().lower() == text.lower() and url not in out:
            out.append(url)
    return out


def money(cell):
    m = EURO_RE.fullmatch(cell.strip())
    if not m:
        raise ValueError(f"'{cell}' isn't a rent in euro")
    n = Decimal(m.group(1).replace(",", "") + (m.group(2) or ""))
    return int(n) if n == int(n) else float(n)


def listing(html, base=LISTING):
    """[(name, open?, url)] for each scheme card on one page of the listing, in page order. Each card is a heading,
    a "#### Status" line and a "Read More" link; if those don't line up, the layout changed and nothing is guessed."""
    cards = []
    for chunk in main_text(html).split("\n### ")[1:]:
        lines = [x for x in chunk.splitlines() if x.strip()]
        if "#### Status" in lines[1:-1]:
            cards.append((lines[0], lines[lines.index("#### Status") + 1] == "Applications Open"))
    urls = link_urls(html, base, "Read More")
    if not cards or len(cards) != len(urls):
        raise ValueError(f"the listing's layout changed ({len(cards)} schemes but {len(urls)} 'Read More' links)")
    return [(n, o, u) for (n, o), u in zip(cards, urls)]


def scheme_from(html, url, today):
    """One scheme page of the listing as a scheme file's fields. Raises ValueError, in plain English, if anything is
    missing or doesn't add up, so a wrong fact never reaches the site."""
    lines = text_lines(html)

    def after(label, need=True):
        hits = [i for i, x in enumerate(lines) if x.lower() == label.lower()]
        if len(hits) == 1 and hits[0] + 1 < len(lines):
            return lines[hits[0] + 1]
        if need or hits:
            raise ValueError(f"the page has {len(hits)} '{label}' lines, not one")
        return None

    full = next((x[3:].strip() for x in lines if x.startswith("## ")), "")
    county = re.fullmatch(r"Co\. (\S+)", after(f"## {full}") or "")
    place, provider = after("### Location"), after("### Approved Housing Body", False) or after("### Local Authority")
    if not full or not county or not place.endswith(f"Co. {county.group(1)}"):
        raise ValueError("the name, county or location isn't where it should be")
    # the table of homes: header cells (Property Type, Number of Homes, …, Cost Rent, …), then the same number per row
    top = next((i for i, x in enumerate(lines) if x.lower() == "property type"), None)
    if top is None:
        raise ValueError("there's no table of homes ('Property Type')")
    heads = []
    for x in lines[top:]:
        if not HEAD_RE.match(x):
            break
        heads.append(x.lower())
    cells = []
    for x in lines[top + len(heads):]:
        if x.startswith("#"):
            break
        cells.append(x)
    rent_col = next((i for i, h in enumerate(heads) if "cost rent" in h), None)
    homes_col = next((i for i, h in enumerate(heads) if "number of homes" in h), None)
    if rent_col is None or not cells or len(cells) % len(heads):
        raise ValueError(f"the table of homes doesn't line up ({len(heads)} columns, {len(cells)} cells)")
    rows = [cells[i:i + len(heads)] for i in range(0, len(cells), len(heads))]
    rents, every, count = {}, {}, 0
    for r in rows:
        m = SIZE_RE.search(r[0])
        if not m:
            raise ValueError(f"can't tell the size of '{r[0]}'")
        size = "studio" if m.group(1) else f"{WORDS.get(m.group(2).lower(), m.group(2))}-bed"
        rent = money(r[rent_col])
        rents[size] = min(rents.get(size, rent), rent)
        every.setdefault(size, set()).add(rent)
        if homes_col is not None:
            if not r[homes_col].isdigit():
                raise ValueError(f"'{r[homes_col]}' isn't a number of homes")
            count += int(r[homes_col])
    # cross-checks against the page's own summary, when it gives one
    start, beds, avail = after("### Starting From", False), after("### Bedrooms", False), after("### Availability", False)
    if start and abs(money(start) - min(rents.values())) >= 1:
        raise ValueError(f"'Starting From' says {start}, but the cheapest rent in the table is €{euro(min(rents.values()))}")
    if beds and {s.split("-")[0] for s in rents} != set(re.findall(r"\d", beds)) | ({"studio"} if "studio" in beds.lower() else set()):
        raise ValueError(f"'Bedrooms' says {beds}, but the table has {', '.join(rents)}")
    homes = int(re.fullmatch(r"(\d+) Units?", avail).group(1)) if avail and re.fullmatch(r"(\d+) Units?", avail) else None
    if avail and (homes is None or homes_col is not None and count != homes):
        raise ValueError(f"'Availability' says {avail}, but the table adds up to {count} homes")
    closes = after("Applications Close:", False)
    if closes:
        try:
            closes = dt.datetime.strptime(closes, "%d %B %Y at %H:%M").replace(tzinfo=IRL).isoformat()
        except ValueError:
            raise ValueError(f"can't read the closing date '{closes}'") from None
    moves = {m.group(1) for m in AVAILABLE.finditer(re.sub(r"\s+", " ", " ".join(lines)))}
    ber_col = next((i for i, h in enumerate(heads) if h.startswith("ber")), None)
    bers = {r[ber_col].strip() for r in rows} if ber_col is not None else set()
    apply = next((u for u in link_urls(html, url, "Apply Now")
                  if u.startswith("https://") and urllib.parse.urlsplit(u).netloc.endswith(".ie")), url)
    name = full.split(",")[0].strip()          # "Kilcarbery Grange, Clondalkin, Dublin 22" → "Kilcarbery Grange"
    town = place.rsplit(", Co. ", 1)[0].split(", ")[-1]
    s = {"title": short_title(name, town),
         "description": (f"{homes or 'New'} Cost Rental home{'' if homes == 1 else 's'} at {name}, {place}, let by "
                         f"{provider}, {'from ' if len({x for v in every.values() for x in v}) > 1 else 'at '}€{euro(min(rents.values()))} a month."
                         + (f" Closing date: {label(closes)}." if closes else "")),
         "name": name, "place": place, "county": county.group(1), "provider": provider}
    s.update({"homes": homes} if homes else {})
    s["rents"] = {k: rents[k] for k in SIZES if k in rents}
    s.update({"rents_from": True} if any(len(v) > 1 for v in every.values()) else {})
    s.update({"closes": closes} if closes else {})
    s.update({"available": moves.pop()} if len(moves) == 1 else {})  # two different dates: say neither
    s.update({"ber": bers.pop()} if len(bers) == 1 and all(BER.fullmatch(b) for b in bers) else {})
    if any("allocation plan" in x.lower() for x in lines):
        s["allocation_plan"] = "The official listing says an allocation plan applies: some applicants may get priority. Read it before you apply."
    s.update(apply_url=apply, source_url=url, auto=True, verified=today, added=today)
    return s


class PlainDumper(yaml.SafeDumper):
    def ignore_aliases(self, data):  # no "&id001" shortcuts for repeated dates: Jekyll may refuse them
        return True


def slug_for(name, taken):
    base = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower())
    base, n = base.strip("-") or "scheme", 2
    slug = base
    while slug in taken or slug in RESERVED:
        slug, n = f"{base}-{n}", n + 1
    return slug


def short_title(name, town):
    """The longest of these that fits TITLE_MAX (the page's headline shows the full name and place anyway)."""
    tries = ([] if town.lower() in name.lower() else [f"{name}, {town}: Cost Rental homes", f"{name}, {town}: Cost Rental"]) \
        + [f"{name}: Cost Rental homes", f"{name}: Cost Rental"]
    fit = next((t for t in tries if len(t) <= TITLE_MAX), None)
    return fit or name[:TITLE_MAX].rsplit(" ", 1)[0].rstrip(",:;-")  # a very long name: cut at a word boundary


def scheme_text(s):
    """The file, checked to read back exactly as meant (so a stray character can never break a deploy)."""
    text = ("---\n# Published automatically from the official listing by scripts/cost_rental.py, which keeps it up to\n"
            "# date. To correct it by hand, also delete the `auto: true` line, or the robot will change it back.\n"
            + yaml.dump(s, Dumper=PlainDumper, sort_keys=False, allow_unicode=True, width=1000) + "---\n")
    if front_matter_of(text) != s:
        raise ValueError("the file wouldn't read back exactly as written")
    return text


def norm(name):
    return re.sub(r"[^a-z0-9]", "", name.split(",")[0].lower())


def publish(first_page, now, live):
    """New schemes on the listing become files; files with `auto: true` follow their official page. Returns (files
    written, problems for the issue)."""
    today, schemes, problems, written = now.astimezone(IRL).date(), load_schemes(), [], []
    cards, page, html = [], 1, first_page
    while True:  # open schemes come first: read on while a whole page of them is open (12 a page)
        got = listing(html, f"{LISTING}?page={page}" if page > 1 else LISTING)
        cards += got
        if not all(o for _, o, _ in got) or page == 5:
            break
        page += 1
        st, _, html = fetch(f"{LISTING}?page={page}")
        if st != "ok":
            break  # no more pages (or not today: the next run reads it)
    on_list = {u: o for _, o, u in cards}

    def save(slug, s, why):
        text = scheme_text(s)
        print(f"{why}: _cost_rental/{slug}.md\n{text}")
        if live:
            (SCHEMES / f"{slug}.md").write_text(text, encoding="utf-8")
        written.append(SCHEMES / f"{slug}.md")

    for name, is_open, url in cards:
        here = [s for s in schemes.values() if url in (s["source_url"], s["apply_url"])]
        if not is_open or any(s.get("auto") or not over(s, now) for s in here):
            continue  # closed, or on the site already (the robot's own files are kept in step, or reopened, below)
        st, _, body = fetch(url)  # same site as the listing, whose robots.txt the watcher has just checked
        try:
            if st != "ok":
                raise ValueError(f"its page can't be read ({body[:60]})")
            s = scheme_from(body, url, today)
            # the same development, already on the site from the landlord's own page (matched by source, not by apply link:
            # one landlord page can serve many schemes)
            same = [o for o in schemes.values() if o["source_url"] in (url, s["apply_url"]) or norm(o["name"]) == norm(s["name"])]
            current = [o for o in same if not over(o, now)]
            if status(s, now) != "accepting_applications" or any(
                    o["source_url"] == s["apply_url"] or o["rents"] == s["rents"]
                    or s.get("closes") and o.get("closes") and when(o["closes"], True) == when(s["closes"], True) for o in current):
                continue  # its closing time has passed already, or it's the same round
            if current:
                raise ValueError("a scheme with this name is already open on the site, with another rent and closing date: "
                                 "is this a second round? If so, add it by hand")
            before = [o for o in same if o["source_url"] in (url, s["apply_url"])]
            if any(not s.get("closes") or o.get("closes") and when(s["closes"]) <= when(o["closes"], True) for o in before):
                raise ValueError("the site says it's closed, but the listing says it's open and gives no later closing date")
            slug = slug_for(s["name"], set(schemes))
            if problems_in(slug, s, today):
                raise ValueError("; ".join(problems_in(slug, s, today)))
        except ValueError as e:
            problems.append(f"{name} ({url}): {e}")
            continue
        schemes[slug] = s
        save(slug, s, "New scheme")
    for slug, old in schemes.items():  # keep the robot's own files in step with their official page
        reopened = over(old, now) and on_list.get(old["source_url"]) is True
        if not old.get("auto") or SCHEMES / f"{slug}.md" in written or not reopened and status(old, now) not in (
                "accepting_applications", "verification_required"):
            continue
        url, change = old["source_url"], None
        if on_list.get(url) is False:
            new, change = {**old, "status": "closed"}, "The official listing now says applications are closed"
        else:
            st, _, body = fetch(url)
            if reopened and st != "ok":
                continue  # nothing to go on today
            if st == "broken":  # gone isn't proof of closed: say it needs checking (an issue asks a person to look)
                if old.get("status") != "verification_required":
                    new, change = ({**old, "status": "verification_required",
                                    "status_note": "Its page was taken off the official listing, so ask the landlord whether applications are still open."},
                                   "Taken off the official listing")
            elif st != "ok":
                continue  # can't tell today: try again next run
            else:
                try:
                    fresh = scheme_from(body, url, today)
                except ValueError as e:
                    problems.append(f"{old['name']} ({url}), already on the site, not updated: {e}")
                    continue
                # the page's facts, in the usual field order; everything else (name, added, history, anything
                # added by hand such as rent_place) stays as it was
                new = {**fresh, **{k: v for k, v in old.items()
                                   if k not in TRACKED and k not in ("title", "description", "status", "status_note")}}
                what = sorted({TRACKED[k] for k in TRACKED if old.get(k) != new.get(k)})
                if reopened:
                    if status(new := {**new, "verified": today}, now) != "accepting_applications":
                        continue  # the listing still says open, but the closing time has passed
                    new["added"] = today  # a new round: announced again
                    change = REOPENED + (f", now closing {label(new['closes'])}" if new.get("closes") else "") + (
                        f" (the last round closed {label(old['closes'], True)})" if old.get("closes") and old["closes"] != new.get("closes") else "")
                elif what:
                    change = "Updated from the official listing: " + ", ".join(what) + (
                        f" (now closing {label(new['closes'])})" if "closing date" in what and new.get("closes") else "")
                elif old.get("status"):
                    change = "Back on the official listing"
                elif old["verified"] != today:  # read again, nothing changed: move "last checked" on, once a day
                    save(slug, {**old, "verified": today}, "Checked again")
                    continue
        if change:
            new = {**new, "verified": today, "history": (old.get("history") or []) + [{"date": today, "change": change}]}
            if problems_in(slug, new, today):
                problems.append(f"{old['name']} ({url}), already on the site, not updated: "
                                + "; ".join(problems_in(slug, new, today)))
                continue
            save(slug, new, "Updated")
    return written, problems


def commit(paths, why):
    """Commit these files to main and push, as the Actions bot (only on GitHub, for the live run)."""
    import subprocess
    run = lambda *a: subprocess.run(a, check=True, cwd=ROOT)  # noqa: E731
    run("git", "add", "--", *map(str, paths))
    run("git", "-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
        "commit", "-q", "-m", why)
    run("git", "pull", "-q", "--rebase", "origin", "main")
    run("git", "push", "-q", "origin", "HEAD:main")  # if this fails, the run stops with an error (and an issue)


# ---------- free alerts: Telegram channel, copy-paste drafts ----------
#
# Events, each sent at most once (the key is scheme|event|added date, so a scheme listed again later, with a new
# `added` date, gets new alerts):
#   listed   a scheme open or opening soon was added in the last 3 days
#   opened   applications opened in the last day (only if it was announced while still opening soon)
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
            if st in ("accepting_applications", "opening_soon") and now - dt.datetime.combine(added, dt.time(0), IRL) < 3 * DAY:
                out.append((slug, "listed", key("listed")))
            continue
        announced = sent_at.get(key("listed"))
        if not announced or st != "accepting_applications":
            continue
        if s.get("opens") and key("opened") not in done and announced < when(s["opens"]) <= now < when(s["opens"]) + DAY:
            out.append((slug, "opened", key("opened")))
        elif (s.get("closes") and key("closing") not in done and now - announced > DAY
              and when(s["closes"], True) - 2 * DAY <= now < when(s["closes"], True) - dt.timedelta(hours=1)):
            out.append((slug, "closing", key("closing")))
    return out


def message(event, s, b, url):
    """The alert text: only checked facts, and always the official route to apply."""
    head = {"listed": "New Cost Rental homes" if b["status"] == "accepting_applications" else "Cost Rental homes opening soon",
            "opened": "Applications now open", "closing": "Closing soon"}[event]
    when_line = (f"Applications open {b['opens_label']}\n" if b["status"] == "opening_soon" and b["opens_label"] else "") + \
        (f"Applications close {b['closes_label']} (Irish time)" if b["closes_label"] else "No closing date published yet")
    homes = f" ({s['homes']} home{'s' if s['homes'] != 1 else ''})" if s.get("homes") else ""
    where = "a Dublin council area" if b["dublin"] else "outside Dublin"
    return (f"{head}: {s['name']}, {s['place']}\n\n"
            f"Landlord: {s['provider']}\n"
            f"{b['sizes'][:1].upper()}{b['sizes'][1:]}, {b['price'][:1].lower() + b['price'][1:]} a month{homes}\n"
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
    if live:
        commit([ALERTS_LOG], f"Cost Rental alerts: {why}")  # if this fails, the run stops before sending anything


def notify():
    live = bool(os.environ.get("GITHUB_TOKEN")) and os.environ.get("GITHUB_REF_NAME") == "main"
    alerts = yaml.safe_load(SETTINGS.read_text(encoding="utf-8")).get("alerts") or {}
    chat, paste = chat_of(alerts.get("telegram")), alerts.get("paste_drafts") is True
    if not chat and not paste:
        print("Alerts: no Telegram channel and no copy-paste drafts set in _data/cost_rental.yml yet, so nothing to send.")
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
            if paste and live:
                gh("POST", "/issues", {"title": f"Alert to paste: {schemes[slug]['name']} ({event})", "body":
                   "Copy this into the channel you post to by hand, "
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
    slug = (data["lists"]["open"] + data["lists"]["soon"] + list(schemes))[0]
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
    assert bad(county="Co. Dublin") and bad(council="Dublin County Council")       # a council, if given, must be exact
    assert bad(source_url="http://lda.ie/x") and bad(apply_url="https://example.com/apply")
    assert bad(closes="2026-12-09T12:00:00+01:00")                                  # December is GMT, not summer time
    assert not bad(closes="2027-06-09T12:00:00+01:00", opens="2027-06-01")          # June is summer time
    assert bad(opens="2026-12-10")                                                   # opens after it closes
    assert bad(verified=dt.date(2026, 12, 8)) and bad(name="<script>") and bad(status="accepting_applications") and bad(colour="red")
    assert problems_in("eligibility", good, today) and problems_in("The Crossings", good, today)
    # status from the dates; a date-only close means the end of that day in Ireland
    utc = dt.timezone.utc
    assert status(good, dt.datetime(2026, 11, 24, 23, 0, tzinfo=utc)) == "opening_soon"
    assert status(good, dt.datetime(2026, 12, 9, 11, 59, tzinfo=utc)) == "accepting_applications"
    assert status(good, dt.datetime(2026, 12, 9, 12, 1, tzinfo=utc)) == "closed"
    day_only = {**good, "closes": "2027-06-09", "verified": dt.date(2027, 6, 8)}
    assert status(day_only, dt.datetime(2027, 6, 9, 22, 30, tzinfo=utc)) == "accepting_applications"     # 23:30 Irish summer time
    assert status(day_only, dt.datetime(2027, 6, 9, 23, 1, tzinfo=utc)) == "closed"    # past midnight in Ireland
    assert status({**good, "status": "temporarily_unavailable"}, dt.datetime(2026, 12, 1, tzinfo=utc)) == "temporarily_unavailable"
    unsure = {**good, "status": "verification_required"}
    assert status(unsure, dt.datetime(2026, 12, 9, 11, tzinfo=utc)) == "verification_required"
    assert status(unsure, dt.datetime(2026, 12, 9, 13, tzinfo=utc)) == "closed"         # its published closing date has passed
    # the shared examples: status() here, and the numbers the browser's schemeStatus() is given for them
    for c in json.loads(CASES.read_text(encoding="utf-8")):
        s, now = {**c["scheme"], "verified": dt.date.fromisoformat(c["scheme"]["verified"])}, dt.datetime.fromisoformat(c["now"])
        ms = lambda t: int(t.timestamp() * 1000)  # noqa: E731
        browser = [ms(when(s["opens"])) if s.get("opens") else 0, ms(when(s["closes"], True)) if s.get("closes") else 0,
                   s.get("status", ""), ms(now), ms(review_at(s))]
        assert status(s, now) == c["status"], (c["name"], status(s, now))
        assert browser == c["browser"], (c["name"], browser)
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
    assert x["status"] == "accepting_applications" and x["cap"] == 66000 and d["lists"]["open"] == ["x"]
    assert [r["min_net"] for r in x["rows"]] == [35109, 47829, 54858]           # LDA's band for €1,395: from €47,829
    assert x["price"] == "From €1,024" and x["rows"][1]["rent"] == "1,395" and not x["rows"][2]["over_cap"]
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
    # cents, and no closing date published yet (accepting for 7 days after a person's check, listed last)
    assert not bad(rents={"2-bed": 1346.59}) and bad(rents={"2-bed": 1346.591}) and bad(rents={"2-bed": True})
    no_close = {k: v for k, v in good.items() if k != "closes"}
    assert problems_in("x", no_close, today) == [] and status(no_close, dt.datetime(2026, 12, 13, 12, tzinfo=utc)) == "accepting_applications"
    assert status(no_close, dt.datetime(2026, 12, 14, 0, 1, tzinfo=utc)) == "verification_required"  # Waterfall Heights, Dec 2026
    assert rebuild_due({"x": no_close}, t(13, 18), t(14, 6)) and not rebuild_due({"x": no_close}, t(14, 6), t(14, 12))
    assert duplicates({"a": good, "b": good}, t(8, 6)) and not duplicates({"a": good, "b": good}, t(10, 6))
    src = {"sources": [{"id": "lda"}]}
    assert [p["id"] for p in pages_to_watch(src, {"x": no_close, "r": {**good, "auto": True}}, t(8, 6))] == ["lda", "scheme-x"]
    assert is_bot_check("One moment, please...\nPlease wait while your request is being verified...") and not is_bot_check("Cost Rental homes")
    d = page_data({"a": {**no_close, "rents": {"2-bed": 1346.59}}, "b": good}, rules, dt.datetime(2026, 12, 8, tzinfo=utc))
    assert d["lists"]["open"] == ["b", "a"] and d["total"] == 2 and d["schemes"]["a"]["closes_label"] == ""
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
    assert due(dt.datetime(2026, 12, 8, 15, tzinfo=utc), [sent("listed", t7)]) == []       # nobody has confirmed that it opened
    sch = {"x": {**soon, "verified": dt.date(2026, 12, 8)}}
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
    # a hand-added scheme whose page hasn't changed: the robot's visit counts, once a day, only while a person's check stands
    g, saved = globals(), SCHEMES
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        g["SCHEMES"] = Path(tmp)
        (Path(tmp) / "x.md").write_text("---\n# Checked by hand\nverified: 2026-12-07\nadded: 2026-12-07\n---\n")
        seen, long = t(7, 9).isoformat(), {**good, "closes": "2027-01-09"}
        assert still_the_same("x", long, seen, t(8, 9)) == "---\n# Checked by hand\nverified: 2026-12-08\nadded: 2026-12-07\n---\n"
        assert still_the_same("x", long, seen, t(20, 9))                         # stale, but the page never changed: fresh again
        for s_, since_, now_ in ((long, seen, t(7, 18)),                          # checked today already
                                 (long, t(9, 9).isoformat(), t(10, 9)),           # the page changed after the person's check
                                 ({**long, "opens": "2026-12-09"}, seen, t(9, 9)),  # opened since: a person has to look
                                 ({**long, "status": "temporarily_unavailable"}, seen, t(8, 9)), (good, seen, t(10, 9))):
            assert still_the_same("x", s_, since_, now_) is None
        g["SCHEMES"] = saved
    # the feed: status first, new entries for news, closed schemes leave after 30 days
    feed = lambda s, now: [(i["title"].split(":")[0], i["id"]) for i in page_data({"x": s}, rules, now)["feed"]]  # noqa: E731
    assert feed(good, t(8, 9)) == [("Accepting applications", "")] and feed(good, t(10, 9)) == [("Closed", "")]
    assert feed(good, dt.datetime(2027, 1, 9, tzinfo=utc)) == []
    moved = {**good, "history": [{"date": dt.date(2026, 12, 8), "change": "Updated from the official listing: closing date"}]}
    assert feed(moved, t(8, 9)) == [("Accepting applications", "#closing-date-2026-12-08"), ("Accepting applications", "")]
    assert feed({**soon, "verified": dt.date(2026, 12, 8)}, t(8, 15))[0] == ("Accepting applications", "#opened-2026-12-08")
    assert feed({**good, "history": [{"date": dt.date(2026, 12, 7), "change": REOPENED}]}, t(8, 9)) == [("Accepting applications", "#reopened-2026-12-07")]
    assert why(soon).startswith("Nobody has confirmed that applications opened on Tuesday 8 December 2026 at 14:00")
    # contradictions in the built page: a warning on an open scheme, a countdown of zero in the page's code
    warn = "<p>Nobody has confirmed since 1 June</p>"
    assert warning_problems("x", warn, "accepting_applications") and not warning_problems("x", warn, "verification_required")
    assert not warning_problems("x", '<p data-text="Nobody has confirmed since 1 June" hidden></p>', "accepting_applications")
    none = {"lists": {"open": []}, "schemes": {}, "answer": ["No scheme is open.", ""]}
    assert page_problems('<p data-answer><strong>No scheme is open.</strong> </p><b data-count="open">0</b>', none) == []
    assert len(page_problems('<p data-answer><strong>1 scheme is open.</strong> </p><b data-count="open">1</b>', none)) == 2
    # the answer at the top, and prices that say "from" only when homes differ
    say = lambda now, **k: " ".join(page_data(k, rules, now)["answer"])  # noqa: E731
    assert say(t(8, 9), x=good) == "1 scheme is taking applications. It closes on 9 December at 12:00."
    assert say(t(10, 9), x=good) == "No scheme we know of is taking applications right now. The Crossings was the last to close, on 9 December at 12:00."
    assert say(t(8, 9), x=no_close, y={**good, "name": "Elm"}) == "2 schemes are taking applications. The next to close is Elm, on 9 December at 12:00."
    assert say(t(7, 9), x=soon) == "No scheme we know of is taking applications right now. The Crossings opens on 8 December at 14:00."
    assert price(good) == "From €1,024" and price({"rents": {"2-bed": 1612.31}}) == "€1,612.31" and price({"rents": {"2-bed": 900}, "rents_from": True}) == "From €900"
    two_, d = {"x": good, "y": {**good, "name": "Elm"}}, None
    assert page_data(two_, rules, t(8, 9))["schemes"]["x"]["general"] and not page_data({"x": good}, rules, t(8, 9))["schemes"]["x"]["general"]
    # landlord profiles: valid, matched to schemes, and used for each scheme's own rent test
    real = landlords()
    assert landlord_problems(real) == [], landlord_problems(real)
    broken = {"landlords": [{**real["landlords"][0], "url": "http://x.com", "checked": None, "pct": 350, "time": "", "sizes": {"2-bed": ["couple"]}}]}
    assert len(landlord_problems(broken)) == 5
    find = lambda n: (landlord_of(n, real["landlords"]) or {}).get("id")  # noqa: E731
    assert [find(n) for n in ("Clúid Housing", "Tuath Housing Association", "Land Development Agency", "South Dublin County Council", "Monaghan County Council")] == ["cluid", "tuath", "lda", "sdcc", None]
    at42 = page_data({"x": {**good, "provider": "Clúid Housing", "rents": {"1-bed": 1245}}}, rules, t(8, 9))["schemes"]["x"]
    assert at42["pct"] == 42 and at42["rows"][0]["min_net"] == 35572             # 1,245 × 12 ÷ 42%
    assert household_words("C:1-2") == "a couple with 1 or 2 children" and household_words("1:2-") == "a lone parent with 2 or more children"
    assert household_words("C:1-3") == "a couple with 1 to 3 children" and household_words("1") == "one person"
    merged = guides({"usual": real["usual"], "landlords": [{**real["landlords"][0], "skip": ["b"], "docs": [{"id": "a", "text": "own"}, {"id": "z", "text": "extra"}]}]},
                    [{"id": "a", "text": "core"}, {"id": "b", "text": "not asked"}, {"id": "c", "text": "core"}])["landlords"][0]["docs"]
    assert [(d["id"], d["text"]) for d in merged] == [("a", "own"), ("c", "core"), ("z", "extra")]
    # move-in dates, as the listing words them (real sentences, Dec 2026)
    said = lambda x: (AVAILABLE.search(x) or [None, None])[1]  # noqa: E731
    assert said("This home is expected to become available to let from early January.") == "early January"
    assert said("This home is available from late February 2027") == "late February 2027" and said("available from mid-January") == "mid-January"
    assert said("is expected to become available at the end of December.") == "the end of December" and said("available to let immediately") == "immediately"
    assert said("These apartments are available for rent") is None
    assert not bad(available="mid-January", ber="A2") and bad(available="soon") and bad(ber="Z")
    html = '<a href="/homes/new-scheme">New Scheme</a> <a class=x href=\'/about\'>About us</a> <a href=\'/x/y\'>New</a>'
    assert links_for(html, "https://lda.ie/homes/", added) == ["https://lda.ie/homes/new-scheme"]
    card = '<a href="/x/new-scheme-relets" class="cover" aria-label="New Scheme, Lucan"></a>'
    assert links(card) == [("/x/new-scheme-relets", "New Scheme, Lucan")]                   # a picture card's link
    import contextlib
    import io
    with contextlib.redirect_stdout(io.StringIO()):  # the files it would write: not needed in the deploy log
        self_test_publish()
    print("cost_rental self-test passed")


def self_test_publish():
    """Publishing from the national listing, on made-up pages laid out like the real ones."""
    def raises(f):
        try:
            f()
        except ValueError:
            return True
        return False

    def card(name, st, href):
        return (f"<h3>{name}</h3><p>Prices starting from €1,200</p><h4>Status</h4><p>{st}</p><h4>Location</h4>"
                f"<p>Lucan, Co. Dublin</p><a href='{href}'><span>Read More</span></a>")
    two = ("<main><h2>New Homes To Rent</h2>" + card("Elm Court, Lucan", "Applications Open", "/rent/elm/")
           + card("Ash Row", "Applications Closed", "/rent/ash/") + "</main>")
    elm, ash = LISTING + "elm/", LISTING + "ash/"
    assert listing(two) == [("Elm Court, Lucan", True, elm), ("Ash Row", False, ash)]
    assert raises(lambda: listing(two.replace("Read More", "Details", 1)))   # cards and links don't line up
    one = "<tr><td>One-bed apartment</td><td>2</td><td>€1,200</td></tr><tr><td>2 bedroom duplex</td><td>1</td><td>€1,450.50</td></tr>"

    def page(rows=one, start="€1,200", beds="1 &amp; 2 Bed", avail="3 Units", close="09 June 2027 at 12:00",
             apply="https://www.elmhousing.ie/apply/"):
        return (f"<main><h2>Elm Court, Lucan</h2><p>Co. Dublin</p><a href='{apply}'>Apply Now&nbsp;</a>"
                + (f"<p>Applications Close:</p><p>{close}</p>" if close else "")
                + f"<h3>Starting From</h3><p>{start}</p><h3>Location</h3><p>Lucan, Co. Dublin</p><h3>Bedrooms</h3>"
                f"<p>{beds}</p><h3>Availability</h3><p>{avail}</p><p>A few words about the homes.</p><table><tr>"
                f"<th>Property Type</th><th>Number of Homes</th><th>BER Rating</th><th>Cost Rent (€)</th></tr>"
                + re.sub(r"(<td>€)", r"<td>A2</td>\1", rows) + "</table><h3>Approved Housing Body</h3><p>Elm Housing</p>"
                "<p>t: 01 234 5678</p></main>")
    day = dt.date(2027, 6, 1)
    s = scheme_from(page(), elm, day)
    assert short_title("Oscar Traynor Woods, Phase Two", "Coolock") == "Oscar Traynor Woods, Phase Two: Cost Rental"
    assert short_title("Kilcarbery Grange", "Clondalkin") == "Kilcarbery Grange, Clondalkin: Cost Rental"  # "homes" would be 48
    assert short_title("Lucan Village", "Lucan") == "Lucan Village: Cost Rental homes"
    assert all(len(short_title("A Very Long Development Name Indeed, Phase " + "Two " * k, "Somewhere Far")) <= TITLE_MAX
               for k in range(12))
    assert s == {"title": "Elm Court, Lucan: Cost Rental homes", "description": "3 Cost Rental homes at Elm Court, Lucan, "
                 "Co. Dublin, let by Elm Housing, from €1,200 a month. Closing date: Wednesday 9 June 2027 at 12:00.",
                 "name": "Elm Court", "place": "Lucan, Co. Dublin", "county": "Dublin", "provider": "Elm Housing",
                 "homes": 3, "rents": {"1-bed": 1200, "2-bed": 1450.5}, "closes": "2027-06-09T12:00:00+01:00", "ber": "A2",
                 "apply_url": "https://www.elmhousing.ie/apply/", "source_url": elm, "auto": True, "verified": day,
                 "added": day}, s                                                   # June: Irish summer time (+01:00)
    assert problems_in("elm-court", s, day) == [] and front_matter_of(scheme_text(s)) == s
    assert "&id" not in scheme_text(s)
    assert scheme_from(page(apply="https://apply.example.com/"), elm, day)["apply_url"] == elm  # not .ie: the listing
    assert "closes" not in scheme_from(page(close=""), elm, day)
    assert scheme_from(page(one + "<tr><td>1 Bed</td><td>1</td><td>€1,260</td></tr>", avail="4 Units"),
                       elm, day)["rents_from"] is True                      # two 1-bed rents: the cheaper, "from"
    assert scheme_from(page("<tr><td>Studio</td><td>3</td><td>€990</td></tr>", start="€990", beds="Studio"),
                       elm, day)["rents"] == {"studio": 990}
    for bad_page in (page(start="€1,250"),                                 # "Starting From" isn't the cheapest rent
                     page(beds="1, 2 &amp; 3 Bed"),                         # sizes don't match "Bedrooms"
                     page(avail="5 Units"),                                 # homes don't add up
                     page(one.replace("One-bed apartment", "Penthouse")),   # a home of unknown size
                     page(one.replace("<td>2</td>", "", 1)),                # a missing cell: the table doesn't line up
                     page(close="9th of June"),                             # a closing date that can't be read
                     page(rows=one.replace("€1,200", "1200 a month"))):     # a rent that isn't in euro
        assert raises(lambda: scheme_from(bad_page, elm, day)), bad_page
    assert slug_for("Páirc an Ghleanna, Co. Mayo", set()) == "pairc-an-ghleanna-co-mayo"
    assert slug_for("Elm Court", {"elm-court"}) == "elm-court-2" and slug_for("Feed", set()) == "feed-2"
    # a whole run, with the official pages served from memory
    g, now = globals(), dt.datetime(2027, 6, 1, 10, tzinfo=dt.timezone.utc)
    saved, web, files, real_text = (g["fetch"], g["load_schemes"]), {}, {}, g["scheme_text"]
    g["fetch"] = lambda u: ("ok", u, web[u]) if u in web else ("broken", u, "HTTP 404")
    g["load_schemes"] = lambda: dict(files)
    try:
        web.update({elm: page(), ash: page()})
        written, probs = publish(two, now, False)
        assert [w.name for w in written] == ["elm-court.md"] and probs == []      # the closed one is left alone
        files["elm-court"] = {**s, "closes": "2027-06-05T12:00:00+01:00", "rent_place": "lucan-dublin"}
        written, probs = publish(two, now, False)                                 # the page has a new closing date
        assert [w.name for w in written] == ["elm-court.md"] and probs == []
        web[elm] = page(start="€9")
        assert publish(two, now, False) == ([], [f"Elm Court ({elm}), already on the site, not updated: 'Starting "
                                                 "From' says €9, but the cheapest rent in the table is €1,200"])
        files["elm-court"] = s
        web[elm] = page()
        assert publish(two, now, False) == ([], [])                               # nothing changed: nothing written
        kept = {}
        g["scheme_text"] = lambda f: kept.clear() or kept.update(f) or real_text(f)
        files["elm-court"] = {**s, "verified": day - dt.timedelta(days=1)}
        assert publish(two, now, False)[0] and kept["verified"] == day and "history" not in kept  # "last checked" moves on
        files["elm-court"] = s
        assert publish(two.replace("Applications Open", "Applications Closed"), now, False)[0]  # closed early
        del web[elm]
        gone = two.replace(card("Elm Court, Lucan", "Applications Open", "/rent/elm/"), "")
        assert publish(gone, now, False)[0] and kept["status"] == "verification_required"  # gone isn't proof of closed
        files["elm-court"] = dict(kept)
        assert publish(gone, now, False) == ([], [])                              # said once, not on every run
        web[elm] = page()
        assert publish(two, now, False)[0] and "status" not in kept and "status_note" not in kept  # back on the listing
        files["elm-court"] = {k: v for k, v in s.items() if k != "auto"}           # a hand-made file: never touched
        assert publish(two.replace("Applications Open", "Applications Closed"), now, False) == ([], [])
        files.clear()
        files["elm"] = {**s, "auto": None, "source_url": "https://www.elmhousing.ie/elm-court"}
        assert publish(two, now, False) == ([], [])                               # already listed from the landlord's page
        # a second round, and a scheme that reopens: never skipped in silence
        files["elm"] = {**files["elm"], "rents": {"1-bed": 999}, "closes": "2027-06-02T12:00:00+01:00"}
        assert publish(two, now, False)[1] == [f"Elm Court, Lucan ({elm}): a scheme with this name is already open on the site, "
                                               "with another rent and closing date: is this a second round? If so, add it by hand"]
        past = {**s, "closes": "2027-05-20T12:00:00+01:00", "added": dt.date(2027, 5, 1), "verified": dt.date(2027, 5, 20)}
        files.clear(); files["elm-court"] = past                                    # the robot's own file reopens
        written, probs = publish(two, now, False)
        assert [w.name for w in written] == ["elm-court.md"] and probs == [] and kept["added"] == day
        assert kept["history"][0]["change"] == ("Applications reopened, now closing Wednesday 9 June 2027 at 12:00 "
                                                "(the last round closed Thursday 20 May 2027 at 12:00)")
        web[elm] = page(close="20 May 2027 at 12:00")                               # listing slow to say closed: not a reopening
        assert publish(two, now, False) == ([], [])
        web[elm] = page()
        files["elm-court"] = {k: v for k, v in past.items() if k != "auto"}         # a hand-made file: a new one beside it
        assert [w.name for w in publish(two, now, False)[0]] == ["elm-court-2.md"]
        web[elm] = page(close="")                                                   # open again but no date: a person looks
        assert publish(two, now, False)[0] == [] and "no later closing date" in publish(two, now, False)[1][0]
        files.clear()
        web[elm] = page(start="€1,250")
        assert publish(two, now, False)[1][0].startswith("Elm Court, Lucan (https://newstarterhomes.ie/rent/elm/): 'Starting")
    finally:
        g["fetch"], g["load_schemes"] = saved
        g["scheme_text"] = real_text


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "--self-test":
        self_test()
    elif cmd == "check":
        sys.exit(check())
    elif cmd == "export":
        export()
    elif cmd == "check-pages":
        sys.exit(check_pages(Path(sys.argv[2])))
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
