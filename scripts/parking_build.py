"""Data for the free parking map at malavnaik.com/free-parking/ (rebuilt weekly by .github/workflows/parking-refresh.yml).

    python3 scripts/parking_build.py --self-test   offline tests of the rules that decide what's "free" (every deploy)
    python3 scripts/parking_build.py probe [id …]  list council datasets' notes, files and fields (to add a dataset)
    python3 scripts/parking_build.py               download, sort, check, and write the files below

Two files, kept apart because their licences differ:
  data/parking/osm.json       car parks from OpenStreetMap (ODbL 1.0, "© OpenStreetMap contributors"): community data.
                              A free car park within SCENIC_M of a viewpoint or beach also gets "v": that place, how far
                              it is, and which way the view faces (if OpenStreetMap records it), for the sunrise and
                              sunset spots.
  data/parking/official.json  accessible parking bays from council open data on data.gov.ie (CC BY 4.0)
  _data/parking_summary.json  counts for the pages (built from the two files)

The one rule that matters most: a car park is only ever called free when OpenStreetMap says fee=no AND somebody recorded
that the public may use it. No charge but nobody recorded who may park is its own kind, "check", never "free"; a name
like a hotel's, shop's or school's marks it as probably for customers or staff. Customer-only, permit and resident
parking is never "free"; private parking, and car parks with no fee information, are left out and counted, not guessed.
If any check fails, nothing is written and the live map keeps the last good data.
"""
import datetime as dt
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from site_health import is_client_word  # noqa: E402  (names from open data must not trip the site's client-name rule)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/parking"
SUMMARY = ROOT / "_data/parking_summary.json"
UA = {"User-Agent": "malavnaik.com parking map builder (+https://malavnaik.com/contact/)"}
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter",
            "https://overpass.private.coffee/api/interpreter"]
MAX_AGE_DAYS = 3  # a server whose copy of the map is older than this is skipped
TRIES = 7  # about 21 minutes of waiting in all before the run gives up and keeps last week's data
IE_BOX = (51.3, -10.7, 55.5, -5.9)  # the island of Ireland, to catch coordinates that went wrong
# Council datasets on data.gov.ie (CC BY 4.0): accessible parking bays, the official layer shown at launch.
OFFICIAL = {
    "accessible-parking-spaces-dcc": "Dublin City Council",
    "accessible-parking-bays-dlr": "Dún Laoghaire-Rathdown County Council",
    "accessible-parking-spaces-sdcc4": "South Dublin County Council",
    "accessible_parking_spaces_fcc": "Fingal County Council",
    "accessibleparkingbays": "Galway City Council",
    "kildare-accessible-parking": "Kildare County Council",
}
PUBLIC = {"yes", "public", "permissive"}         # access values that mean anyone may park; blank is NOT one of them
CUSTOMERS = {"customers", "destination"}         # only for people visiting the shop, hotel, etc.
PERMIT = {"permit", "residents"}                 # only with a permit
RULES = 2                                        # raise it when the kinds below change, so counts aren't compared across the change
CATEGORIES = {  # code: what the map calls it
    "free": "Free, public access recorded",
    "free-limited": "Free with a time limit, public access recorded",
    "check": "No charge, but check who may park",
    "conditional": "Free at some times",
    "paid": "Paid",
    "customers": "Customers only",
    "permit": "Permit holders only",
    "park-ride": "Park & Ride",
}
# Names that suggest a car park isn't for the general public. They only add a warning beside the label, never a claim.
NOT_PUBLIC_NAME = re.compile(
    r"\b(tesco|lidl|aldi|supervalu|eurospar|dunnes|centra|spar|mace|woodie'?s|hardware|shopping|retail|business park|shops?|"
    r"hotel|inn|bar|pub|b&b|restaurant|golf|gaa|clubs?|gym|tennis|stadium|leisure centre|sports centre|staff|offices?|"
    r"schools?|college|campus|scoil|hospital|clinic|mortuary|health centre|nursing home|rfc|omniplex|mcdonald'?s|costa|undertakers|garda|apartments?|residents?|customers?|patrons?)\b", re.I)
COACHES = re.compile(r"\b(coach|bus|truck|lorry|hgv)(es|s)?\b( (and|&) \w+)?( car)? park(ing)?\b", re.I)
SAME_M = 10      # two entries of the same kind this close are one car park
SCENIC_M = 400   # a viewpoint or beach this close (straight line, about a 5-minute walk) makes a free car park scenic
FREE_KINDS = ("free", "free-limited", "check")  # what the sunrise and sunset lists use
# Compass points OpenStreetMap uses in direction=, in degrees clockwise from north.
WINDS = {w: i * 22.5 for i, w in enumerate("N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split())}
MIN_FREE = 1000  # fewer car parks with no charge than this in a new download means something broke (about 2,500 expected)


# ---------- the rules ----------

DAYS = dict(zip("Mo Tu We Th Fr Sa Su PH".split(), "Mon Tue Wed Thu Fri Sat Sun".split() + ["public holidays"]))
_DAY = "(?:" + "|".join(DAYS) + ")"
_MONTH = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)"
_CLOCK = r"(?:\d{1,2}:\d\d|sunrise|sunset)"
_RULE = re.compile(rf"(?:({_MONTH}(?:-{_MONTH}| \d{{1,2}})?) )?(?:({_DAY}(?:[-,]{_DAY})*) )?({_CLOCK}-{_CLOCK}(?:, ?{_CLOCK}-{_CLOCK})*|off|closed)")
NUMBER_WORDS = {"one": 1, "two": 2, "three": 3, "four": 4}


def recorded_as(v):
    """For a value this script can't read: the value itself, never a guess."""
    return f"recorded as \u201c{str(v)[:80]}\u201d, check the sign"


def hours_text(v):
    """OpenStreetMap opening hours in plain English ("Mo-Sa 08:30-18:30": "Mon to Sat, 08:30 to 18:30"), or None if this
    can't read all of it."""
    v = (v or "").strip()
    if v == "24/7":
        return "all day, every day"
    out = []
    for rule in re.split(r"\s*;\s*|(?<=\d\d),\s*(?=[A-Z])", v):
        m = _RULE.fullmatch(rule.strip())
        if not m:
            return None
        months, days, times = m.groups()
        when = [months.replace("-", " to ")] if months else []
        if days:
            when.append(re.sub("[A-Z][a-zH]", lambda d: DAYS[d[0]], days.replace("-", " to ").replace(",", ", ")))
        if times in ("off", "closed"):
            when.append("closed")
        else:
            spans = [x.split("-") for x in re.split(r", ?", times)]
            when.append(" and ".join("all day" if a in ("00:00", "0:00") and b in ("24:00", "00:00") else
                                     f"{a} to {'midnight' if b in ('24:00', '00:00') else b}" for a, b in spans))
        out.append(", ".join(when))
    return "; ".join(out)


def stay_text(v):
    """A longest stay in plain English, or None when there is no limit ("no", "unlimited"). A bare number is minutes."""
    v = (v or "").strip().lower()
    if v in ("", "no", "none", "unlimited"):
        return None
    m = re.fullmatch(r"(\d+(?:\.\d+)?|one|two|three|four) ?(h|hrs?|hours?|m|mins?|minutes?|days?)?", v)
    if not m or not re.search(r"[1-9a-z]", m[1]):  # unreadable, or a limit of zero
        return recorded_as(v)
    n = float(NUMBER_WORDS.get(m[1], m[1]) if m[1] in NUMBER_WORDS else m[1])
    unit = "day" if (m[2] or "").startswith("d") else "hour" if (m[2] or "").startswith("h") else "minute"
    if unit == "minute" and n >= 60 and n % 30 == 0:
        n, unit = n / 60, "hour"
    return f"{n:g} {unit}{'' if n == 1 else 's'}"


def condition_text(v):
    """The part after "@" in fee:conditional in plain English ("Mon to Sat, 10:00 to 18:00, for stays over 1 hour"), or None."""
    v = v.strip()
    if v.startswith("(") and v.endswith(")"):
        v = v[1:-1]
    out = []
    for part in re.split(r"\s+AND\s+", v):
        m = re.fullmatch(r"stay\s*([<>])=?\s*(.+)", part.strip())
        if m:
            stay = stay_text(m[2])
            text = stay and "recorded as" not in stay and f"for stays {'over' if m[1] == '>' else 'under'} {stay}"
        else:
            text = hours_text(part)
        if not text:
            return None
        out.append(text)
    return ", ".join(out)


def charge(t):
    """(kind, words) for a car park's charge tags. Kind: "no", "yes", "times" (free at some times, and both the basic charge
    and the times are readable), "customers" (free for customers only), or None when nothing readable is recorded."""
    fee = (t.get("fee") or "").strip()
    low, hours = fee.lower(), hours_text(re.sub(r"\bmo-fr\b", "Mo-Fr", fee))
    base, words = None, None
    if low == "no" or re.fullmatch(r"0([.,]0+)?", low):
        base = "no"
    elif low == "yes":
        base = "yes"
    elif low in ("interval", "part_time"):
        base, words = "yes", "at some times, which aren't recorded"
    elif hours:
        base, words = "yes", hours
    elif re.search(r"\d", low):
        base, words = "yes", recorded_as(fee)
    cond = (t.get("fee:conditional") or "").strip()
    if not cond:
        return base, words
    m = re.fullmatch(r"(yes|no|free)\s*@\s*(.+)", cond)
    if m and m[1] != "yes" and "customers" in m[2]:
        return "customers", "free for customers" + (", others pay" if base == "yes" else "")
    when = m and condition_text(m[2])
    if not when:
        return "yes", recorded_as(cond)
    if m[1] == "yes":
        return ("times", f"{when}; no charge at other times") if base == "no" else ("yes", f"{when}; other times not recorded")
    return ("times", f"free {when}; charges at other times") if base == "yes" else \
        ("no", None) if base == "no" else ("yes", f"free {when}; other times not recorded")


def who(t):
    """Who may park: "public" only when somebody recorded it, "customers", "permit", "private" (or anything unusual), or
    None when nobody recorded it. A restriction on any of these tags wins."""
    vals = [t[k] for k in ("access", "vehicle", "motor_vehicle", "motorcar") if t.get(k)]
    for v in vals:
        if v not in PUBLIC:
            return "customers" if v in CUSTOMERS else "permit" if v in PERMIT else "private"
    return "public" if vals else None


def classify(t):
    """(category, charge in words) for one OpenStreetMap car park's tags; (None, reason) when it's left out."""
    access, (fee, words) = who(t), charge(t)
    if access == "private":
        return None, "private"
    if COACHES.search(t.get("name") or ""):
        return None, "coaches"
    if access in ("customers", "permit"):
        return access, words
    if t.get("park_ride", "no") != "no":
        return "park-ride", words or {"yes": "there is a charge", "no": "marked as no charge"}.get(fee, "not recorded, check the sign")
    if fee is None:
        return None, "no_charge_info"
    if fee != "no":
        return {"yes": "paid", "times": "conditional", "customers": "customers"}[fee], words
    if access is None:
        return "check", None
    return ("free-limited" if stay_text(t.get("maxstay")) else "free"), None


def category(t):
    """Map category for one OpenStreetMap car park's tags, or None to leave it out."""
    return classify(t)[0]


def view_dirs(value):
    """A viewpoint's direction= tag as compass ranges [from, to], clockwise, or None if it's missing or unreadable.
    "W" or "270" means a view about 90 degrees wide around that direction, "200-340" that range, "0-360" all round;
    several can be given with ";"."""
    def deg(v):
        if v.upper() in WINDS:
            return WINDS[v.upper()]
        try:
            d = float(v)
        except ValueError:
            return None
        return d if 0 <= d <= 360 else None
    out = []
    for part in (value or "").replace(" ", "").split(";"):
        ends = [deg(e) for e in part.split("-")] if part else [None]
        if None in ends or len(ends) > 2:
            return None
        if len(ends) == 1:
            out.append([round(ends[0] - 45) % 360, round(ends[0] + 45) % 360])
        elif ends[0] % 360 == ends[1] % 360:
            out.append([0, 360])  # "0-360": all round
        else:
            out.append([round(ends[0]) % 360, round(ends[1]) % 360])
    return out or None


def scenic(el):
    """(kind, name, lat, lon, view ranges, points on its edge) for a viewpoint or beach, or None. A viewpoint is one point;
    a beach comes with its outline, because the middle of a long strand can be kilometres from its car parks."""
    t = el.get("tags", {})
    kind = "viewpoint" if t.get("tourism") == "viewpoint" else "beach" if t.get("natural") == "beach" else None
    lines = [part["geometry"] for part in [el] + el.get("members", []) if part.get("geometry")]
    edge = [p for line in lines for p in along([(c["lat"], c["lon"]) for c in line if c])]
    box, mid = el.get("bounds"), el.get("center", {})
    lat, lon = (el["lat"], el["lon"]) if "lat" in el else (mid.get("lat"), mid.get("lon")) if mid else \
        ((box["minlat"] + box["maxlat"]) / 2, (box["minlon"] + box["maxlon"]) / 2) if box else (None, None)
    if not kind or lat is None:
        return None
    return kind, clean_name(t.get("name")), lat, lon, view_dirs(t.get("direction")) if kind == "viewpoint" else None, edge or [(lat, lon)]


def along(line):
    """A line's corners plus points between them, at most 40 m apart, so the nearest one is the edge to within a few metres."""
    out = line[:1]
    for (y1, x1), (y2, x2) in zip(line, line[1:]):
        n = int(metres(y1, x1, y2, x2) // 40) + 1
        out += [(y1 + (y2 - y1) * i / n, x1 + (x2 - x1) * i / n) for i in range(1, n + 1)]
    return out


def metres(y1, x1, y2, x2):
    dy, dx = y1 - y2, (x1 - x2) * math.cos(math.radians(y1))
    return 111320 * math.hypot(dy, dx)


def add_scenic(spots, places):
    """Give each free car park the nearest viewpoint within SCENIC_M (a beach if there's no viewpoint) as
    "v": [kind, name, metres, view ranges or null]. Returns how many got one."""
    cell = lambda y, x: (int(y // 0.01), int(x // 0.015))  # noqa: E731  (cells of about 1.1 km by 1 km)
    grid = {}
    for p in places:
        for y, x in p[5]:
            grid.setdefault(cell(y, x), []).append((y, x, p))
    n = 0
    for s in spots:
        if s["c"] not in FREE_KINDS:
            continue
        cy, cx = cell(s["y"], s["x"])
        near = [(p[0] != "viewpoint", metres(s["y"], s["x"], y, x), p)
                for dy in (-1, 0, 1) for dx in (-1, 0, 1) for y, x, p in grid.get((cy + dy, cx + dx), [])]
        near = [t for t in near if t[1] <= SCENIC_M]
        if near:
            _, m, p = min(near, key=lambda t: t[:2])
            s["v"] = [p[0], p[1], int(round(m, -1)), p[4]]
            n += 1
    return n


def joined(spots):
    """The car parks with double entries made one: two of the same kind within SAME_M, with the same name or only one
    named (often a point and an outline of the same place). The fuller entry stays, with what only the other one had."""
    cell = lambda s: (int(s["y"] // 0.001), int(s["x"] // 0.001))  # noqa: E731  (at least 60 m wide)
    grid, out = {}, []
    for s in sorted(spots, key=len, reverse=True):
        cy, cx = cell(s)
        twin = next((o for dy in (-1, 0, 1) for dx in (-1, 0, 1) for o in grid.get((cy + dy, cx + dx), [])
                     if o["c"] == s["c"] and metres(o["y"], o["x"], s["y"], s["x"]) <= SAME_M
                     and (not o.get("n") or not s.get("n") or o["n"].lower() == s["n"].lower())), None)
        if twin:
            twin.update({k: v for k, v in s.items() if k not in twin})
        else:
            grid.setdefault((cy, cx), []).append(s)
            out.append(s)
    return out


def fold(name):
    """A name the way people type it: no fadas, capitals or punctuation, "st" for "saint". The finder does the same
    (fold in assets/islands/parkingmap.js)."""
    plain = "".join(c for c in unicodedata.normalize("NFD", name.lower()) if not unicodedata.combining(c))
    return re.sub(r"\bsaint\b", "st", re.sub(r"[^a-z0-9]+", " ", re.sub(r"['\u2019]", "", plain)).strip())


SIGHTS = ("attraction", "zoo", "theme_park", "museum")


def landmark(el):
    """[name, lat, lon, kind, other names] for a place people search for by name, or None."""
    t = el.get("tags", {})
    kind = (t.get("place") if t.get("place") in TOWNS else "island" if t.get("place") == "island" else
            "station" if t.get("railway") == "station" else "beach" if t.get("natural") == "beach" else
            "viewpoint" if t.get("tourism") == "viewpoint" else
            "sight" if t.get("tourism") in SIGHTS or t.get("leisure") in ("park", "stadium") and t.get("wikidata") else None)
    if not kind or t.get("attraction") or t.get("zoo") or (kind == "station" and t.get("usage") == "tourism"):  # zoo animals and rides
        return None
    if kind == "viewpoint" or kind == "beach":
        v = scenic(el)
        lat, lon = v[2:4] if v else (None, None)
    else:
        lat, lon = (el["lat"], el["lon"]) if "lat" in el else (el.get("center", {}).get("lat"), el.get("center", {}).get("lon"))
    name = clean_name(t.get("name"))
    if lat is None or len(fold(name)) < 3:
        return None
    if kind == "station" and "station" not in fold(name):
        name += " station"
    other = {clean_name(t.get(k)) for k in ("name:en", "name:ga", "alt_name", "loc_name") if t.get(k)}
    if kind == "island" and name == "\u00c1rainn":
        other.add("Inis M\u00f3r")  # the biggest Aran island: OpenStreetMap has only its other two names
    other = sorted(o for o in other if o and fold(o) not in fold(name))
    return [name, round(lat, 3), round(lon, 3), kind] + ([" / ".join(other)] if other else [])


def search_list(els):
    """The places the search box knows, each once: a sight with a town's name next to that town adds nothing."""
    order = {k: i for i, k in enumerate(TOWNS + ("island", "station", "beach", "sight", "viewpoint"))}
    seen, out = {}, []
    for p in sorted((p for p in map(landmark, els) if p), key=lambda p: (order[p[3]], p[0], p[1])):
        near = seen.setdefault(fold(p[0]), [])
        if not any(metres(p[1], p[2], y, x) < 3000 for y, x in near):
            near.append((p[1], p[2]))
            out.append(p)
    return out


def clean_name(name):
    """A name as shown on the map, or "" if it would break the repo's rule about naming the employer's client."""
    name = re.sub(r"\s+", " ", name or "").strip()[:80]
    return "" if any(is_client_word(w) for w in re.findall(r"[A-Za-z]+", name)) else name


def spot(el):
    """One compact record for data/parking/osm.json, or None."""
    t = el.get("tags", {})
    cat, words = classify(t)
    lat, lon = (el["lat"], el["lon"]) if "lat" in el else (el.get("center", {}).get("lat"), el.get("center", {}).get("lon"))
    if not cat or lat is None:
        return None
    r = {"y": round(lat, 5), "x": round(lon, 5), "c": cat, "id": f"{el['type'][0]}{el['id']}"}
    raw_hours, checked = t.get("opening_hours"), t.get("check_date") or t.get("survey:date") or ""
    extra = {"n": clean_name(t.get("name")), "h": raw_hours and (hours_text(raw_hours) or recorded_as(raw_hours)),
             "m": stay_text(t.get("maxstay")), "f": words,
             "k": t.get("capacity") if re.search(r"[1-9]", t.get("capacity") or "") else None,
             "d": checked if re.fullmatch(r"\d{4}-\d\d(-\d\d)?", checked) else None,
             "e": (el.get("timestamp") or "")[:7],  # the month somebody last edited it, which isn't the same as checked it
             "w": t.get("capacity:disabled") if t.get("capacity:disabled") not in (None, "no", "0", "unknown") else None}
    r.update({k: str(v)[:140] for k, v in extra.items() if v})
    if cat in FREE_KINDS and NOT_PUBLIC_NAME.search(t.get("name") or ""):
        r["q"] = 1  # the name suggests customers or staff, whatever was recorded
    if cat == "conditional" and who(t) is None:
        r["u"] = 1  # nobody recorded who may park
    return r


def centre(geom):
    """A point for a GeoJSON geometry: the point itself, or the average of a line's or area's corners."""
    if geom["type"] == "Point":
        return geom["coordinates"][:2]
    flat = []
    def walk(c):
        if c and isinstance(c[0], (int, float)):
            flat.append(c[:2])
        else:
            for x in c:
                walk(x)
    walk(geom["coordinates"])
    return [sum(p[0] for p in flat) / len(flat), sum(p[1] for p in flat) / len(flat)] if flat else None


def street(props):
    """The most useful place description a council's record has (Fingal's is in capitals, under WHERE_)."""
    for k, v in props.items():
        if v and re.search(r"street|road|location|address|name|desc|where", k, re.I) and not re.search(r"id$|^fid", k, re.I):
            v = str(v)
            town = props.get("town") or ""  # Kildare's "Main Street" needs its town
            return clean_name((v.title() if v.isupper() else v) + (f", {town}" if town and town not in v else ""))
    return ""


def spaces(props):
    """How many bays a council's record says the spot has, or None."""
    for k, v in props.items():
        if re.search(r"no_of_spaces", k, re.I) and isinstance(v, int) and v > 0:
            return v
    return None


def text_of(raw):
    """A downloaded file as text: UTF-8, or Windows encoding (Dublin City Council's accessible bays file uses it)."""
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace")


def inside_ireland(y, x):
    return IE_BOX[0] <= y <= IE_BOX[2] and IE_BOX[1] <= x <= IE_BOX[3]


# ---------- downloads ----------

def get(url, data=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def whole(answer, now=None):
    """An Overpass answer, or an error if it's partial or old. A server that runs out of time or memory still answers "OK",
    with only part of the data and a note ("remark") saying so; and a backup server can be weeks behind the real map."""
    remark = answer.get("remark") or ""
    if re.search(r"error|timed out|out of memory", remark, re.I):
        raise RuntimeError(f"partial answer: {remark[:150]}")
    as_of = (answer.get("osm3s") or {}).get("timestamp_osm_base") or ""
    try:
        age = (now or dt.datetime.now(dt.timezone.utc)) - dt.datetime.fromisoformat(as_of.replace("Z", "+00:00"))
    except ValueError:
        raise RuntimeError(f"no readable date for its copy of the map ({as_of[:40]!r})") from None
    if age > dt.timedelta(days=MAX_AGE_DAYS):
        raise RuntimeError(f"its copy of the map is {age.days} days old")
    return answer


def overpass(query):
    err = ""
    for attempt in range(TRIES):
        server = OVERPASS[attempt % len(OVERPASS)]
        try:
            body = get(server, urllib.parse.urlencode({"data": query}).encode(), timeout=400)
            try:
                answer = whole(json.loads(body))
            except ValueError:  # an error page instead of data: show its error, so the log says what the server said
                page = re.sub(r"<[^>]+>|\s+", " ", body[:4000].decode("utf-8", "replace"))
                raise RuntimeError("not data: " + re.sub(r"^.*?(?=Error)", "", page).strip()[:200])
            print(f"Overpass: {server} answered with {len(answer.get('elements', []))} items, map as of {answer['osm3s']['timestamp_osm_base']}", flush=True)
            return answer
        except Exception as e:  # busy, down or a partial answer: wait and try the next server
            err = f"{server}: {type(e).__name__}: {e}"
            print(f"Overpass try {attempt + 1} failed ({err[:260]})", flush=True)
            if attempt < TRIES - 1:
                time.sleep(60 * (attempt + 1))  # 1, 2, 3 … minutes: busy servers usually recover within a few
    raise RuntimeError(f"OpenStreetMap's Overpass servers didn't answer after {TRIES} tries. Last error: {err[:200]}")


def council(ds, publisher):
    """(catalogue entry, records) of one council dataset, trying three times: their servers have bad minutes."""
    for attempt in range(3):
        try:
            pkg = ckan(ds)
            url = geojson_url(pkg)
            return pkg, json.loads(text_of(get(url)))["features"] if url else arcgis(pkg)
        except Exception as e:  # noqa: BLE001  (any failure: wait, try again, then say whose data it was)
            print(f"{publisher}: try {attempt + 1} failed ({type(e).__name__}: {e})", flush=True)
            if attempt == 2:
                raise RuntimeError(f"{publisher}'s open data server didn't answer after 3 tries ({e}). Nothing to fix: run it again later") from e
            time.sleep(60 * (attempt + 1))


def arcgis(pkg):
    """Records of a dataset that is only an ArcGIS map service (Kildare's), or None if it has none. Notes the day the
    council last edited them, which these services say, as pkg["edited"]."""
    url = next((r["url"] for r in pkg["resources"] if r["url"].rstrip("/").endswith("/FeatureServer")), None)
    if not url:
        return None
    layer = url.rstrip("/") + "/0"
    edited = (json.loads(get(layer + "?f=json")).get("editingInfo") or {}).get("dataLastEditDate")
    if edited:
        pkg["edited"] = dt.datetime.fromtimestamp(edited / 1000, dt.timezone.utc).date().isoformat()
    answer = json.loads(get(layer + "/query?where=1%3D1&outFields=*&outSR=4326&f=geojson"))
    if "error" in answer or (answer.get("properties") or answer).get("exceededTransferLimit"):
        raise RuntimeError("the map service sent an error or only part of the list")
    return answer["features"]


def ckan(dataset):
    return json.loads(get(f"https://data.gov.ie/api/3/action/package_show?id={dataset}"))["result"]


def geojson_url(pkg):
    for r in pkg["resources"]:
        if (r.get("format") or "").lower() == "geojson" or r["url"].lower().split("?")[0].endswith(".geojson"):
            return r["url"]
    return None


# ---------- building ----------

TOWNS = ("city", "town", "suburb", "village")


def split(els):
    """One Overpass answer sorted into car parks, named things for the search box, and viewpoints and beaches."""
    tag = lambda e, k: e.get("tags", {}).get(k)  # noqa: E731
    return ([e for e in els if tag(e, "amenity") == "parking"],
            [e for e in els if tag(e, "name") and (e["type"] == "node" or tag(e, "place") not in TOWNS)],
            [e for e in els if tag(e, "tourism") == "viewpoint" or tag(e, "natural") == "beach"])


def build_osm():
    # One request, not one per kind: the server often refuses a second request right after a big one.
    q = ('[out:json][timeout:360];area["ISO3166-1"="IE"][admin_level=2]->.a;'
         f'(nwr["amenity"="parking"](area.a);node["place"~"^({"|".join(TOWNS)})$"](area.a);'
         f'nwr["tourism"="viewpoint"](area.a);nwr["tourism"~"^({"|".join(SIGHTS)})$"]["name"](area.a);'
         'nwr["leisure"~"^(park|stadium)$"]["name"]["wikidata"](area.a);'
         'nwr["railway"="station"]["name"](area.a);nwr["place"="island"]["name"](area.a););out center meta;'
         'nwr["natural"="beach"](area.a);out geom;')  # beaches with their outlines
    parking, named, views = split(overpass(q)["elements"])
    spots = [s for s in (spot(e) for e in parking) if s]
    places = search_list(named)
    views = [v for v in (scenic(e) for e in views) if v]
    left_out = {}
    for e in parking:
        cat, reason = classify(e.get("tags", {}))
        if not cat:
            left_out[reason] = left_out.get(reason, 0) + 1
    single = joined(spots)
    left_out["double_entries"] = len(spots) - len(single)
    return len(parking), single, places, views, left_out


def same_records(a, b):
    """Whether two lists of one council's bays are the same, whatever number the council has in the file."""
    strip = lambda rows: [{k: v for k, v in r.items() if k != "s"} for r in rows]  # noqa: E731
    return strip(a) == strip(b)


def build_official(old, today):
    """The council bays. "since" is the date our copy of a council's records last changed; the catalogue's own date
    ("modified") moves even when the records don't."""
    out, sets = [], []
    old_sets = {d["id"]: (i, d) for i, d in enumerate(old.get("datasets", []))}
    for ds, publisher in OFFICIAL.items():
        pkg, feats = council(ds, publisher)
        if feats is None:
            raise RuntimeError(f"Dataset '{ds}' ({publisher}) no longer has a GeoJSON file or a map service on data.gov.ie")
        n = 0
        for f in feats:
            c = centre(f["geometry"]) if f.get("geometry") else None
            if not c or not inside_ireland(c[1], c[0]):
                continue
            props = f.get("properties") or {}
            rec = {"y": round(c[1], 5), "x": round(c[0], 5), "c": "accessible", "n": street(props), "s": len(sets)}
            if spaces(props):
                rec["k"] = spaces(props)
            out.append(rec)
            n += 1
        if feats and not n:
            raise RuntimeError(f"Dataset '{ds}' has {len(feats)} records but none with usable coordinates "
                               "(maybe a different map projection): ask Claude to look at it with `probe`.")
        since = today
        if ds in old_sets:
            i, before = old_sets[ds]
            if same_records([r for r in old["spots"] if r["s"] == i], [r for r in out if r["s"] == len(sets)]):
                since = before.get("since") or old["built"][:10]
        sets.append({"id": ds, "publisher": publisher, "since": since, "title": pkg["title"], "url": f"https://data.gov.ie/dataset/{ds}",
                     "modified": (pkg.get("metadata_modified") or "")[:10], "count": n,
                     **({"edited": pkg["edited"]} if "edited" in pkg else {})})
    return out, sets


def big_changes(old, new):
    """Counts (kinds of parking, councils) that moved by more than a fifth since the last build, in words. Small counts
    are skipped, and nothing is compared with a build made by different rules."""
    if old.get("rules") != new["rules"]:
        return []
    pairs = [(CATEGORIES[c], old["counts"].get(c, 0), n) for c, n in new["counts"].items()]
    before = {d["id"]: d["count"] for d in old["datasets"]}
    pairs += [(f"bays from {d['publisher']}", before.get(d["id"], 0), d["count"]) for d in new["datasets"]]
    return [f"\"{what}\" went from {a} to {b}, more than a fifth. If that's right, run it again by hand with \"Accept big changes\" ticked"
            for what, a, b in pairs if a >= 50 and abs(b - a) > a * 0.2]


def check(total, spots, places, official, sets, views):
    problems = []
    if len(views) < 500:
        problems.append(f"only {len(views)} viewpoints and beaches came back from OpenStreetMap (a few thousand expected)")
    free = sum(s["c"] in FREE_KINDS for s in spots)
    if total < 20000:
        problems.append(f"only {total} car parks came back from OpenStreetMap (about 35,000 expected)")
    if free < MIN_FREE:
        problems.append(f"only {free} car parks with no charge (at least {MIN_FREE} expected)")
    towns = sum(p[3] in TOWNS for p in places)
    if towns < 200 or len(places) - towns < 200:
        problems.append(f"only {towns} towns and {len(places) - towns} landmarks for the search box (several hundred expected)")
    bad = [s for s in spots + official if not inside_ireland(s["y"], s["x"])]
    if bad:
        problems.append(f"{len(bad)} spots fall outside Ireland, e.g. {bad[0]}")
    problems += [f"dataset {s['id']} came back empty" for s in sets if not s["count"]]
    return problems


def main():
    now = dt.datetime.now(dt.timezone.utc)
    old = json.loads(SUMMARY.read_text()) if SUMMARY.exists() else {}
    total, spots, places, views, left_out = build_osm()
    scenic_n = add_scenic(spots, views)
    old_official = json.loads((OUT / "official.json").read_text()) if (OUT / "official.json").exists() else {}
    official, sets = build_official(old_official, now.date().isoformat())
    counts = {c: sum(s["c"] == c for s in spots) for c in CATEGORIES}
    problems = check(total, spots, places, official, sets, views)
    if os.environ.get("ACCEPT_BIG_CHANGES") != "true":
        problems += big_changes(old, {"rules": RULES, "counts": counts, "datasets": sets})
    if problems:
        for p in problems:
            print(f"::error::CHECK FAILED: {p}")
        print("Nothing was saved; the live map keeps last week's data.")
        return 1
    dublin = [s for s in spots if 53.20 <= s["y"] <= 53.64 and -6.55 <= s["x"] <= -6.04]
    scenic_dir = sum(bool(s.get("v") and s["v"][3]) for s in spots)
    summary = {"built": now.date().isoformat(), "rules": RULES, "osm_total": total, "counts": counts, "left_out": left_out,
               "check_by_name": sum("q" in s for s in spots),
               "accessible": len(official),
               "scenic": {"free_near_view": scenic_n, "view_direction_recorded": scenic_dir,
                          "viewpoints": sum(v[0] == "viewpoint" for v in views), "beaches": sum(v[0] == "beach" for v in views)},
               "places": {k: sum(p[3] == k for p in places) for k in sorted({p[3] for p in places})},
               "dublin": {c: sum(s["c"] == c for s in dublin) for c in CATEGORIES}, "datasets": sets}
    OUT.mkdir(parents=True, exist_ok=True)
    write = lambda p, d: p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")  # noqa: E731
    write(OUT / "osm.json", {"licence": "ODbL 1.0: © OpenStreetMap contributors, https://www.openstreetmap.org/copyright",
                             "built": now.isoformat(), "categories": CATEGORIES, "spots": spots, "places": places})
    write(OUT / "official.json", {"licence": "CC BY 4.0, from each council's dataset on data.gov.ie (listed below)",
                                  "built": now.isoformat(), "datasets": sets, "spots": official})
    SUMMARY.write_text(json.dumps(summary, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0


def probe(ids):
    for ds in ids or OFFICIAL:
        try:
            pkg = ckan(ds)
            print(f"\n== {ds}: {pkg['title']} (modified {pkg.get('metadata_modified', '')[:10]})")
            print(f"   licence: {pkg.get('license_title')}; publisher's notes: {re.sub(r'<[^>]+>|\s+', ' ', pkg.get('notes') or '-')[:900]}")
            for r in pkg["resources"]:
                print(f"   {r.get('format')}: {r['url']}")
            url = geojson_url(pkg)
            if url:
                feats = json.loads(text_of(get(url)))["features"]
                print(f"   {len(feats)} features; first: {json.dumps(feats[0], ensure_ascii=False)[:600] if feats else '-'}")
        except Exception as e:  # noqa: BLE001  (a probe reports and carries on)
            print(f"   failed: {type(e).__name__}: {e}")


# ---------- self-test ----------

def self_test():
    # never "free" unless fee=no and open to the public
    pub = {"access": "yes"}
    assert category({"fee": "no"}) == "check"                                    # nobody recorded who may park: never "free"
    assert category({"fee": "no", **pub}) == "free" and category({"fee": "no", "access": "permissive"}) == "free"
    assert category({"fee": "no", "motor_vehicle": "private"}) is None and category({"fee": "no", **pub, "motorcar": "customers"}) == "customers"
    assert category({"fee": "no", "access": "customers"}) == "customers"
    assert category({"fee": "no", "access": "destination"}) == "customers"
    assert category({"fee": "no", "access": "private"}) is None                  # private: left out
    assert category({"fee": "no", "access": "no"}) is None
    assert category({"fee": "no", "access": "residents"}) == "permit"
    assert category({"fee": "no", "access": "delivery"}) is None                 # anything unusual: left out
    assert category({"fee": "no", **pub, "maxstay": "2 hours"}) == "free-limited"
    assert category({"fee": "no", **pub, "maxstay": "unlimited"}) == "free" and category({"fee": "no", "maxstay": "2 hours"}) == "check"
    assert category({"fee": "yes"}) == "paid" and category({"fee": "€2/hour"}) == "paid"
    assert category({}) is None                                                  # fee unknown: never guessed
    assert category({"fee": "No", **pub}) == "free" and category({"fee": "0.00", **pub}) == "free"
    assert category({"fee": "Private"}) is None and category({"fee": "Restricted Access", **pub}) is None   # unreadable: not guessed
    assert classify({"fee": "interval"}) == ("paid", "at some times, which aren't recorded")
    # charges with conditions: "free at some times" only when the basic charge and the times are both readable
    sat = "yes @ (Sa 08:30-18:30)"
    assert classify({"fee": "no", "fee:conditional": sat}) == ("conditional", "Sat, 08:30 to 18:30; no charge at other times")
    assert classify({"fee:conditional": sat}) == ("paid", "Sat, 08:30 to 18:30; other times not recorded")
    assert classify({"fee": "yes", "fee:conditional": "no @ (stay < 15 minutes)"}) == ("conditional", "free for stays under 15 minutes; charges at other times")
    assert category({"fee": "yes", "fee:conditional": "no @ (fall - spring)"}) == "paid"
    assert classify({"fee": "yes", "fee:conditional": "no @ customers"}) == ("customers", "free for customers, others pay")
    assert category({"fee:conditional": "no @ customers (stay < 45 mins)"}) == "customers"
    assert classify({"park_ride": "bus", "fee": "yes"}) == ("park-ride", "there is a charge")
    assert classify({"park_ride": "bus"}) == ("park-ride", "not recorded, check the sign")
    assert category({"park_ride": "no", "fee": "no", **pub}) == "free"
    # coach parks are left out; a street called Coach Road isn't one
    for n in ("Coach Parking", "Muckross House Coach Park", "Park R\u00ed Bus and Truck Car Park"):
        assert classify({"fee": "no", **pub, "name": n}) == (None, "coaches")
    assert category({"fee": "no", **pub, "name": "Coach Road Car Park"}) == "free"
    # hours and limits in plain English, or shown as recorded: never guessed
    assert hours_text("24/7") == "all day, every day" and hours_text("Mo-Su open, 19:30+ closed") is None and hours_text("") is None
    assert hours_text("Mo-Sa 07:00-23:00, Su 08:00-24:00") == "Mon to Sat, 07:00 to 23:00; Sun, 08:00 to midnight"
    assert hours_text("Mo-We 07:00-19:00; Th,Fr 07:00-21:00; Su,PH off") == "Mon to Wed, 07:00 to 19:00; Thu, Fri, 07:00 to 21:00; Sun, public holidays, closed"
    assert hours_text("Apr-Sep 07:00-21:00; Dec 25 off") == "Apr to Sep, 07:00 to 21:00; Dec 25, closed" and hours_text("09:00-sunset") == "09:00 to sunset"
    assert [stay_text(v) for v in ("120", "Two hours", "90 minutes", "1 day", "no", "unlimited")] == ["2 hours", "2 hours", "1.5 hours", "1 day", None, None]
    assert "check the sign" in stay_text("0") and stay_text("10") == "10 minutes"
    assert stay_text("load-unload") == "recorded as \u201cload-unload\u201d, check the sign"
    assert condition_text("(Mo-Sa 10:00-18:00 AND stay > 1 hour)") == "Mon to Sat, 10:00 to 18:00, for stays over 1 hour"
    # records
    s = spot({"type": "way", "id": 7, "center": {"lat": 53.349805, "lon": -6.26031},
              "timestamp": "2026-03-04T10:00:00Z",
              "tags": {"amenity": "parking", "fee": "no", "access": "yes", "name": " Main  St car park ", "maxstay": "3 hours"}})
    assert s == {"y": 53.34981, "x": -6.26031, "c": "free-limited", "id": "w7", "n": "Main St car park", "m": "3 hours", "e": "2026-03"}
    assert spot({"type": "node", "id": 1, "lat": 53.3, "lon": -6.2, "tags": {"access": "private", "fee": "no"}}) is None
    assert spot({"type": "node", "id": 2, "lat": 53.3, "lon": -6.2, "tags": {"fee": "€1.50 per hour"}})["f"] == recorded_as("€1.50 per hour")
    at = {"type": "node", "id": 3, "lat": 53.3, "lon": -6.2}
    assert spot({**at, "tags": {"fee": "no", "name": "Ferrycarrig Hotel Car Park"}})["q"] == 1                # may be for customers
    assert "q" not in spot({**at, "tags": {"fee": "no", "name": "Barrack Street Car Park"}})
    tesco = spot({**at, "tags": {"fee": "no", "access": "yes", "name": "Tesco Car Park"}})
    assert tesco["c"] == "free" and tesco["q"] == 1                          # recorded as public, but still worth a warning
    assert clean_name("Tesco Car Park") == "Tesco Car Park"
    # council records: points, and areas reduced to their middle
    assert centre({"type": "Point", "coordinates": [-6.26, 53.35]}) == [-6.26, 53.35]
    assert centre({"type": "Polygon", "coordinates": [[[0, 0], [2, 0], [2, 2], [0, 2]]]}) == [1, 1]
    assert centre({"type": "MultiPoint", "coordinates": []}) is None
    assert street({"OBJECTID": 4, "Street_Name": "Dame Street"}) == "Dame Street"
    day = dt.datetime(2026, 12, 23, 12, tzinfo=dt.timezone.utc)
    good = {"elements": [1], "osm3s": {"timestamp_osm_base": "2026-12-23T09:00:00Z"}}
    assert whole(good, day) is good
    for refused in ({**good, "remark": "runtime error: Query timed out in \"query\" at line 1 after 361 seconds."},
                    {**good, "osm3s": {"timestamp_osm_base": "2026-11-01T09:00:00Z"}}, {"elements": [1]}):
        try:
            whole(refused, day)
        except RuntimeError:
            continue
        raise AssertionError(f"a partial, old or undated answer must be refused: {refused}")
    assert street({"ID": 1, "WHERE_": "CHAPEL STREET"}) == "Chapel Street"
    assert street({"town": "Naas", "location": "Main Street"}) == "Main Street, Naas" and street({"town": "Naas", "location": "Naas Hospital"}) == "Naas Hospital"
    assert arcgis({"resources": [{"url": "https://example.ie/data.csv"}]}) is None
    assert spaces({"No_of_Spaces": 3}) == 3 and spaces({"No_Of_Spaces": 0}) is None and spaces({}) is None
    assert text_of("Sráid".encode("utf-8")) == "Sráid" and text_of("Sráid".encode("cp1252")) == "Sráid"
    assert inside_ireland(53.35, -6.26) and not inside_ireland(706000, 734000)       # Irish Grid metres aren't lat/lon
    # the checks stop a broken download from replacing good data
    ok, towns = [{"y": 53.3, "x": -6.2, "c": "free"}] * 5000, [["Cork", 51.9, -8.47, "city"], ["Inch", 52.1, -9.9, "beach"]] * 300
    sets, views = [{"id": "a", "count": 3}], [("beach", "", 53.3, -6.2, None, [(53.3, -6.2)])] * 600
    assert check(35000, ok, towns, [], sets, views) == []
    assert check(35000, ok[:900], towns, [], sets, views)                                          # too few
    assert check(500, ok, [], [{"y": 0, "x": 0, "c": "accessible"}], [{"id": "a", "count": 0}], views)
    assert check(35000, ok, towns, [], sets, views[:10])                                           # views missing
    was = {"rules": RULES, "counts": {"free": 1000, "permit": 10}, "datasets": [{"id": "a", "publisher": "A", "count": 500}]}
    now = lambda free, bays, rules=RULES: {"rules": rules, "counts": {"free": free, "permit": 30}, "datasets": [{"id": "a", "publisher": "A", "count": bays}]}  # noqa: E731
    assert big_changes(was, now(1100, 450)) == [] and len(big_changes(was, now(700, 2))) == 2 and len(big_changes(was, now(1300, 500))) == 1
    assert big_changes(was, now(100, 1, RULES + 1)) == [] and big_changes({}, now(1, 1)) == []     # other rules, or a first build
    assert same_records([{"y": 1, "s": 0}], [{"y": 1, "s": 4}]) and not same_records([{"y": 1, "s": 0}], [])
    # one answer sorted into its three kinds; an item can be more than one
    node = lambda i, **t: {"type": "node", "id": i, "tags": t}  # noqa: E731
    els = [node(1, amenity="parking"), node(2, place="town", name="Cobh"), node(3, place="town"), node(4, natural="beach"),
           {"type": "way", "id": 5, "tags": {"place": "village", "name": "Area"}}, node(6, amenity="parking", tourism="viewpoint"), {"type": "node", "id": 7}]
    assert [[e["id"] for e in part] for part in split(els)] == [[1, 6], [2], [4, 6]]
    # a 4 km strand: its middle is 2 km from the car park at its end, its edge is 100 m away
    strand = scenic({"type": "way", "id": 8, "bounds": {"minlat": 52.1, "maxlat": 52.136, "minlon": -9.98, "maxlon": -9.978},
                     "geometry": [{"lat": 52.1, "lon": -9.98}, {"lat": 52.136, "lon": -9.98}, {"lat": 52.136, "lon": -9.978}, {"lat": 52.1, "lon": -9.978}],
                     "tags": {"natural": "beach", "name": "Inch"}})
    lot = [{"y": 52.1354, "x": -9.98146, "c": "free"}, {"y": 52.118, "x": -9.98146, "c": "free"}]  # beside its end, and beside a long straight side
    assert strand[2:4] == (52.118, -9.979) and add_scenic(lot, [strand]) == 2 and lot[0]["v"][2] == lot[1]["v"][2] == 100
    # double entries: a point and an outline of one car park become one; different kinds or names stay apart
    a = {"y": 53.1382, "x": -6.441, "c": "free", "id": "n1", "n": "Sorrel Hill Car Park", "k": "6"}
    b = {"y": 53.13822, "x": -6.44097, "c": "free", "id": "w1", "w": "1"}
    assert joined([dict(a), dict(b)]) == [{**a, "w": "1"}] and len(joined([dict(a), {**b, "c": "paid"}])) == 2
    assert len(joined([dict(a), {**b, "n": "Other"}])) == 2 and len(joined([dict(a), {**b, "y": 53.1384}])) == 2
    # the search list: names people type, one entry per place
    assert fold("D\u00fan Laoghaire") == "dun laoghaire" and fold("Saint Stephen\u2019s Green") == "st stephens green"
    at = lambda i, y, **t: {"type": "node", "id": i, "lat": y, "lon": -9.0, "tags": t}  # noqa: E731
    found = search_list([at(1, 53.0, place="village", name="Inch", **{"name:ga": "An Inse"}), at(2, 53.001, tourism="attraction", name="Inch"),
                         at(3, 52.0, natural="beach", name="Inch"), at(4, 53.0, railway="station", name="Bray"),
                         at(5, 53.0, tourism="attraction", name="Red Panda", attraction="animal"), at(6, 53.0, tourism="viewpoint")])
    zoo = [at(1, 53.0, tourism="zoo", name="Dublin Zoo"), at(2, 53.1, leisure="park", name="Phoenix Park", wikidata="Q1"),
           at(3, 53.2, leisure="park", name="Small Green"), at(4, 53.3, place="island", name="\u00c1rainn")]
    assert [p[0] for p in search_list(zoo)] == ["\u00c1rainn", "Dublin Zoo", "Phoenix Park"] and search_list(zoo)[0][4] == "Inis M\u00f3r"
    assert found == [["Inch", 53.0, -9.0, "village", "An Inse"], ["Bray station", 53.0, -9.0, "station"], ["Inch", 52.0, -9.0, "beach"]]
    # which way a viewpoint looks: only what OpenStreetMap records, never guessed
    assert view_dirs("W") == [[225, 315]] and view_dirs("270") == [[225, 315]] and view_dirs("n") == [[315, 45]]
    assert view_dirs("200-340") == [[200, 340]] and view_dirs("SW-NW") == [[225, 315]] and view_dirs("300-60") == [[300, 60]]
    assert view_dirs("0-360") == [[0, 360]] and view_dirs("E;W") == [[45, 135], [225, 315]]
    assert view_dirs(None) is None and view_dirs("") is None and view_dirs("sea") is None and view_dirs("400") is None
    assert view_dirs("1-2-3") is None and view_dirs("E;up") is None
    assert scenic({"type": "node", "id": 1, "lat": 53.3, "lon": -9.0, "tags": {"tourism": "viewpoint", "direction": "W"}}) \
        == ("viewpoint", "", 53.3, -9.0, [[225, 315]], [(53.3, -9.0)])
    assert scenic({"type": "way", "id": 2, "center": {"lat": 53.3, "lon": -9.0}, "tags": {"natural": "beach", "name": "Silver Strand",
                   "direction": "W"}}) == ("beach", "Silver Strand", 53.3, -9.0, None, [(53.3, -9.0)])      # a beach's direction isn't read
    assert scenic({"type": "node", "id": 3, "lat": 53.3, "lon": -9.0, "tags": {"tourism": "hotel"}}) is None
    # the nearest viewpoint within 400 m wins over a nearer beach; paid car parks and far views get nothing
    lots = [{"y": 53.3, "x": -9.0, "c": "free"}, {"y": 53.3, "x": -9.0, "c": "paid"}, {"y": 53.4, "x": -9.0, "c": "free"},
            {"y": 53.5, "x": -9.0, "c": "check"}]
    vs = [v + ([v[2:4]],) for v in (("beach", "Strand", 53.3005, -9.0, None), ("viewpoint", "Head", 53.302, -9.0, [[225, 315]]),
          ("viewpoint", "Far", 53.406, -9.0, None), ("beach", "Bay", 53.5009, -9.0, None))]
    assert add_scenic(lots, vs) == 2
    assert lots[0]["v"] == ["viewpoint", "Head", 220, [[225, 315]]] and "v" not in lots[1] and "v" not in lots[2]
    assert lots[3]["v"] == ["beach", "Bay", 100, None]
    print("parking_build self-test passed")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "--self-test":
        self_test()
    elif cmd == "probe":
        probe(sys.argv[2:])
    else:
        sys.exit(main())
