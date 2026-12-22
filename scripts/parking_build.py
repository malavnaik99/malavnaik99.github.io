"""Data for the free parking map at malavnaik.com/free-parking/ (rebuilt weekly by .github/workflows/parking-refresh.yml).

    python3 scripts/parking_build.py --self-test   offline tests of the rules that decide what's "free" (every deploy)
    python3 scripts/parking_build.py probe         list each council dataset's files and fields (to add a dataset)
    python3 scripts/parking_build.py               download, sort, check, and write the files below

Two files, kept apart because their licences differ:
  data/parking/osm.json       car parks from OpenStreetMap (ODbL 1.0, "© OpenStreetMap contributors"): community data.
                              A free car park within SCENIC_M of a viewpoint or beach also gets "v": that place, how far
                              it is, and which way the view faces (if OpenStreetMap records it), for the sunrise and
                              sunset spots.
  data/parking/official.json  accessible parking bays from council open data on data.gov.ie (CC BY 4.0)
  _data/parking_summary.json  counts for the pages (built from the two files)

The one rule that matters most: a car park is only ever called free when OpenStreetMap says fee=no AND it is open to
the public. Customer-only, permit and resident parking is never "free"; private parking is left out; car parks with no
fee information are left out rather than guessed. If any check fails, nothing is written and the live map keeps the
last good data.
"""
import datetime as dt
import json
import math
import re
import sys
import time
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
TRIES = 7  # about 21 minutes of waiting in all before the run gives up and keeps last week's data
IE_BOX = (51.3, -10.7, 55.5, -5.9)  # the island of Ireland, to catch coordinates that went wrong
# Council datasets on data.gov.ie (CC BY 4.0): accessible parking bays, the official layer shown at launch.
OFFICIAL = {
    "accessible-parking-spaces-dcc": "Dublin City Council",
    "accessible-parking-bays-dlr": "Dún Laoghaire-Rathdown County Council",
    "accessible-parking-spaces-sdcc4": "South Dublin County Council",
    "accessible_parking_spaces_fcc": "Fingal County Council",
    "accessibleparkingbays": "Galway City Council",
}
PUBLIC = {None, "yes", "public", "permissive"}   # access values that mean anyone may park
CUSTOMERS = {"customers", "destination"}         # only for people visiting the shop, hotel, etc.
PERMIT = {"permit", "residents"}                 # only with a permit
CATEGORIES = {  # code: what the map calls it
    "free": "Free (community data)",
    "free-limited": "Free, time-limited (community data)",
    "conditional": "Free or paid depending on the time (check the hours)",
    "paid": "Paid",
    "customers": "Customers only",
    "permit": "Permit holders only",
    "park-ride": "Park & Ride",
}
SCENIC_M = 400   # a viewpoint or beach this close (straight line, about a 5-minute walk) makes a free car park scenic
FREE_KINDS = ("free", "free-limited", "conditional")
# Compass points OpenStreetMap uses in direction=, in degrees clockwise from north.
WINDS = {w: i * 22.5 for i, w in enumerate("N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split())}
MIN_FREE = 1000  # fewer free car parks than this in a new download means something broke (about 5,000+ expected)


# ---------- the rules ----------

def category(t):
    """Map category for one OpenStreetMap car park's tags, or None to leave it out (private, or fee unknown)."""
    access = t.get("access")
    if access not in PUBLIC:
        return "customers" if access in CUSTOMERS else "permit" if access in PERMIT else None
    if t.get("park_ride", "no") != "no":
        return "park-ride"
    if t.get("fee:conditional"):
        return "conditional"
    fee = t.get("fee")
    if fee == "no":
        return "free-limited" if t.get("maxstay") else "free"
    return "paid" if fee else None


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
    """(kind, name, lat, lon, view ranges) for a viewpoint or beach, or None."""
    t = el.get("tags", {})
    kind = "viewpoint" if t.get("tourism") == "viewpoint" else "beach" if t.get("natural") == "beach" else None
    lat, lon = (el["lat"], el["lon"]) if "lat" in el else (el.get("center", {}).get("lat"), el.get("center", {}).get("lon"))
    if not kind or lat is None:
        return None
    return kind, clean_name(t.get("name")), lat, lon, view_dirs(t.get("direction")) if kind == "viewpoint" else None


def metres(y1, x1, y2, x2):
    dy, dx = y1 - y2, (x1 - x2) * math.cos(math.radians(y1))
    return 111320 * math.hypot(dy, dx)


def add_scenic(spots, places):
    """Give each free car park the nearest viewpoint within SCENIC_M (a beach if there's no viewpoint) as
    "v": [kind, name, metres, view ranges or null]. Returns how many got one."""
    cell = lambda y, x: (int(y // 0.01), int(x // 0.015))  # noqa: E731  (cells of about 1.1 km by 1 km)
    grid = {}
    for p in places:
        grid.setdefault(cell(p[2], p[3]), []).append(p)
    n = 0
    for s in spots:
        if s["c"] not in FREE_KINDS:
            continue
        cy, cx = cell(s["y"], s["x"])
        near = [(p[0] != "viewpoint", metres(s["y"], s["x"], p[2], p[3]), p)
                for dy in (-1, 0, 1) for dx in (-1, 0, 1) for p in grid.get((cy + dy, cx + dx), [])]
        near = [t for t in near if t[1] <= SCENIC_M]
        if near:
            _, m, p = min(near, key=lambda t: t[:2])
            s["v"] = [p[0], p[1], int(round(m, -1)), p[4]]
            n += 1
    return n


def clean_name(name):
    """A name as shown on the map, or "" if it would break the repo's rule about naming the employer's client."""
    name = re.sub(r"\s+", " ", name or "").strip()[:80]
    return "" if any(is_client_word(w) for w in re.findall(r"[A-Za-z]+", name)) else name


def spot(el):
    """One compact record for data/parking/osm.json, or None."""
    t = el.get("tags", {})
    cat = category(t)
    lat, lon = (el["lat"], el["lon"]) if "lat" in el else (el.get("center", {}).get("lat"), el.get("center", {}).get("lon"))
    if not cat or lat is None:
        return None
    r = {"y": round(lat, 5), "x": round(lon, 5), "c": cat, "id": f"{el['type'][0]}{el['id']}"}
    extra = {"n": clean_name(t.get("name")), "h": t.get("opening_hours"), "m": t.get("maxstay"),
             "f": t.get("fee:conditional") or (t.get("fee") if t.get("fee") not in ("yes", "no") else None),
             "k": t.get("capacity"), "d": t.get("check_date") or t.get("survey:date"),
             "w": t.get("capacity:disabled") if t.get("capacity:disabled") not in (None, "no", "0") else None}
    r.update({k: str(v)[:80] for k, v in extra.items() if v})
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
            return clean_name(v.title() if v.isupper() else v)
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


def whole(answer):
    """An Overpass answer, or an error if it's partial: a server that runs out of time or memory still answers "OK",
    with only part of the data and a note ("remark") saying so."""
    remark = answer.get("remark") or ""
    if re.search(r"error|timed out|out of memory", remark, re.I):
        raise RuntimeError(f"partial answer: {remark[:150]}")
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
            print(f"Overpass: {server} answered with {len(answer.get('elements', []))} items", flush=True)
            return answer
        except Exception as e:  # busy, down or a partial answer: wait and try the next server
            err = f"{server}: {type(e).__name__}: {e}"
            print(f"Overpass try {attempt + 1} failed ({err[:260]})", flush=True)
            if attempt < TRIES - 1:
                time.sleep(60 * (attempt + 1))  # 1, 2, 3 … minutes: busy servers usually recover within a few
    raise RuntimeError(f"OpenStreetMap's Overpass servers didn't answer after {TRIES} tries. Last error: {err[:200]}")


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
    """One Overpass answer sorted into car parks, towns for the search box, and viewpoints and beaches."""
    tag = lambda e, k: e.get("tags", {}).get(k)  # noqa: E731
    return ([e for e in els if tag(e, "amenity") == "parking"],
            [e for e in els if e["type"] == "node" and tag(e, "place") in TOWNS and tag(e, "name")],
            [e for e in els if tag(e, "tourism") == "viewpoint" or tag(e, "natural") == "beach"])


def build_osm():
    # One request, not one per kind: the server often refuses a second request right after a big one.
    q = ('[out:json][timeout:360];area["ISO3166-1"="IE"][admin_level=2]->.a;'
         f'(nwr["amenity"="parking"](area.a);node["place"~"^({"|".join(TOWNS)})$"](area.a);'
         'nwr["tourism"="viewpoint"](area.a);nwr["natural"="beach"](area.a););out center tags;')
    parking, towns, views = split(overpass(q)["elements"])
    spots = [s for s in (spot(e) for e in parking) if s]
    places = sorted({(clean_name(t["tags"]["name"]), round(t["lat"], 4), round(t["lon"], 4), t["tags"]["place"]) for t in towns})
    views = [v for v in (scenic(e) for e in views) if v]
    return len(parking), spots, [list(p) for p in places if p[0]], views


def build_official():
    out, sets = [], []
    for ds, publisher in OFFICIAL.items():
        pkg = ckan(ds)
        url = geojson_url(pkg)
        if not url:
            raise RuntimeError(f"Dataset '{ds}' ({publisher}) no longer has a GeoJSON file on data.gov.ie")
        feats = json.loads(text_of(get(url)))["features"]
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
        sets.append({"id": ds, "publisher": publisher, "title": pkg["title"], "url": f"https://data.gov.ie/dataset/{ds}",
                     "modified": (pkg.get("metadata_modified") or "")[:10], "count": n})
    return out, sets


def check(total, spots, places, official, sets, old_free, views):
    problems = []
    if len(views) < 500:
        problems.append(f"only {len(views)} viewpoints and beaches came back from OpenStreetMap (a few thousand expected)")
    free = sum(s["c"] in ("free", "free-limited") for s in spots)
    if total < 20000:
        problems.append(f"only {total} car parks came back from OpenStreetMap (about 35,000 expected)")
    if free < MIN_FREE:
        problems.append(f"only {free} free car parks (at least {MIN_FREE} expected)")
    if old_free and free < old_free * 0.8:
        problems.append(f"free car parks fell from {old_free} to {free} in a week (more than 20%)")
    if len(places) < 200:
        problems.append(f"only {len(places)} towns for the search box (several hundred expected)")
    bad = [s for s in spots + official if not inside_ireland(s["y"], s["x"])]
    if bad:
        problems.append(f"{len(bad)} spots fall outside Ireland, e.g. {bad[0]}")
    problems += [f"dataset {s['id']} came back empty" for s in sets if not s["count"]]
    return problems


def main():
    now = dt.datetime.now(dt.timezone.utc)
    old = json.loads(SUMMARY.read_text()) if SUMMARY.exists() else {}
    total, spots, places, views = build_osm()
    scenic_n = add_scenic(spots, views)
    official, sets = build_official()
    problems = check(total, spots, places, official, sets, old.get("counts", {}).get("free"), views)
    if problems:
        for p in problems:
            print(f"::error::CHECK FAILED: {p}")
        print("Nothing was saved; the live map keeps last week's data.")
        return 1
    counts = {c: sum(s["c"] == c for s in spots) for c in CATEGORIES}
    counts["free"] += counts.pop("free-limited")  # the pages show free and time-limited free together
    counts["free-limited"] = sum(s["c"] == "free-limited" for s in spots)
    dublin = [s for s in spots if 53.20 <= s["y"] <= 53.64 and -6.55 <= s["x"] <= -6.04]
    scenic_dir = sum(bool(s.get("v") and s["v"][3]) for s in spots)
    summary = {"built": now.date().isoformat(), "osm_total": total, "counts": counts, "accessible": len(official),
               "scenic": {"free_near_view": scenic_n, "view_direction_recorded": scenic_dir,
                          "viewpoints": sum(v[0] == "viewpoint" for v in views), "beaches": sum(v[0] == "beach" for v in views)},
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


def probe():
    for ds in OFFICIAL:
        try:
            pkg = ckan(ds)
            print(f"\n== {ds}: {pkg['title']} (modified {pkg.get('metadata_modified', '')[:10]})")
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
    assert category({"fee": "no"}) == "free" and category({"fee": "no", "access": "yes"}) == "free"
    assert category({"fee": "no", "access": "customers"}) == "customers"
    assert category({"fee": "no", "access": "destination"}) == "customers"
    assert category({"fee": "no", "access": "private"}) is None                  # private: left out
    assert category({"fee": "no", "access": "no"}) is None
    assert category({"fee": "no", "access": "residents"}) == "permit"
    assert category({"fee": "no", "access": "delivery"}) is None                 # anything unusual: left out
    assert category({"fee": "no", "maxstay": "2 hours"}) == "free-limited"
    assert category({"fee": "yes"}) == "paid" and category({"fee": "€2/hour"}) == "paid"
    assert category({}) is None                                                  # fee unknown: never guessed
    assert category({"fee": "yes", "fee:conditional": "no @ (Su)"}) == "conditional"
    assert category({"park_ride": "bus", "fee": "no"}) == "park-ride"
    assert category({"park_ride": "no", "fee": "no"}) == "free"
    # records
    s = spot({"type": "way", "id": 7, "center": {"lat": 53.349805, "lon": -6.26031},
              "tags": {"amenity": "parking", "fee": "no", "name": " Main  St car park ", "maxstay": "3 hours"}})
    assert s == {"y": 53.34981, "x": -6.26031, "c": "free-limited", "id": "w7", "n": "Main St car park", "m": "3 hours"}
    assert spot({"type": "node", "id": 1, "lat": 53.3, "lon": -6.2, "tags": {"access": "private", "fee": "no"}}) is None
    assert spot({"type": "node", "id": 2, "lat": 53.3, "lon": -6.2, "tags": {"fee": "€1.50 per hour"}})["f"] == "€1.50 per hour"
    assert clean_name("Tesco Car Park") == "Tesco Car Park"
    # council records: points, and areas reduced to their middle
    assert centre({"type": "Point", "coordinates": [-6.26, 53.35]}) == [-6.26, 53.35]
    assert centre({"type": "Polygon", "coordinates": [[[0, 0], [2, 0], [2, 2], [0, 2]]]}) == [1, 1]
    assert centre({"type": "MultiPoint", "coordinates": []}) is None
    assert street({"OBJECTID": 4, "Street_Name": "Dame Street"}) == "Dame Street"
    assert whole({"elements": [1]}) == {"elements": [1]}
    try:
        whole({"elements": [], "remark": "runtime error: Query timed out in \"query\" at line 1 after 361 seconds."})
        raise AssertionError("a partial answer must be refused")
    except RuntimeError:
        pass
    assert street({"ID": 1, "WHERE_": "CHAPEL STREET"}) == "Chapel Street"
    assert spaces({"No_of_Spaces": 3}) == 3 and spaces({"No_Of_Spaces": 0}) is None and spaces({}) is None
    assert text_of("Sráid".encode("utf-8")) == "Sráid" and text_of("Sráid".encode("cp1252")) == "Sráid"
    assert inside_ireland(53.35, -6.26) and not inside_ireland(706000, 734000)       # Irish Grid metres aren't lat/lon
    # the checks stop a broken download from replacing good data
    ok = [{"y": 53.3, "x": -6.2, "c": "free"}] * 5000
    sets, views = [{"id": "a", "count": 3}], [("beach", "", 53.3, -6.2, None)] * 600
    assert check(35000, ok, [["Cork", 51.9, -8.47, "city"]] * 300, [], sets, 5000, views) == []
    assert check(35000, ok[:3000], [["Cork", 51.9, -8.47, "city"]] * 300, [], sets, 5000, views)   # fell by 40%
    assert check(500, ok, [], [{"y": 0, "x": 0, "c": "accessible"}], [{"id": "a", "count": 0}], None, views)
    assert check(35000, ok, [["Cork", 51.9, -8.47, "city"]] * 300, [], sets, 5000, views[:10])     # views missing
    # one answer sorted into its three kinds; an item can be more than one
    node = lambda i, **t: {"type": "node", "id": i, "tags": t}  # noqa: E731
    els = [node(1, amenity="parking"), node(2, place="town", name="Cobh"), node(3, place="town"), node(4, natural="beach"),
           {"type": "way", "id": 5, "tags": {"place": "village", "name": "Area"}}, node(6, amenity="parking", tourism="viewpoint"), {"type": "node", "id": 7}]
    assert [[e["id"] for e in part] for part in split(els)] == [[1, 6], [2], [4, 6]]
    # which way a viewpoint looks: only what OpenStreetMap records, never guessed
    assert view_dirs("W") == [[225, 315]] and view_dirs("270") == [[225, 315]] and view_dirs("n") == [[315, 45]]
    assert view_dirs("200-340") == [[200, 340]] and view_dirs("SW-NW") == [[225, 315]] and view_dirs("300-60") == [[300, 60]]
    assert view_dirs("0-360") == [[0, 360]] and view_dirs("E;W") == [[45, 135], [225, 315]]
    assert view_dirs(None) is None and view_dirs("") is None and view_dirs("sea") is None and view_dirs("400") is None
    assert view_dirs("1-2-3") is None and view_dirs("E;up") is None
    assert scenic({"type": "node", "id": 1, "lat": 53.3, "lon": -9.0, "tags": {"tourism": "viewpoint", "direction": "W"}}) \
        == ("viewpoint", "", 53.3, -9.0, [[225, 315]])
    assert scenic({"type": "way", "id": 2, "center": {"lat": 53.3, "lon": -9.0}, "tags": {"natural": "beach", "name": "Silver Strand",
                   "direction": "W"}}) == ("beach", "Silver Strand", 53.3, -9.0, None)      # a beach's direction isn't read
    assert scenic({"type": "node", "id": 3, "lat": 53.3, "lon": -9.0, "tags": {"tourism": "hotel"}}) is None
    # the nearest viewpoint within 400 m wins over a nearer beach; paid car parks and far views get nothing
    lots = [{"y": 53.3, "x": -9.0, "c": "free"}, {"y": 53.3, "x": -9.0, "c": "paid"}, {"y": 53.4, "x": -9.0, "c": "free"},
            {"y": 53.5, "x": -9.0, "c": "conditional"}]
    vs = [("beach", "Strand", 53.3005, -9.0, None), ("viewpoint", "Head", 53.302, -9.0, [[225, 315]]),
          ("viewpoint", "Far", 53.406, -9.0, None), ("beach", "Bay", 53.5009, -9.0, None)]
    assert add_scenic(lots, vs) == 2
    assert lots[0]["v"] == ["viewpoint", "Head", 220, [[225, 315]]] and "v" not in lots[1] and "v" not in lots[2]
    assert lots[3]["v"] == ["beach", "Bay", 100, None]
    print("parking_build self-test passed")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "--self-test":
        self_test()
    elif cmd == "probe":
        probe()
    else:
        sys.exit(main())
