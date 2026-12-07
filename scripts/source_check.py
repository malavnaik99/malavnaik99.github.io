"""One-off (re-runnable) check of every outside source the Cost Rental and Free Parking products plan to use.

Runs on GitHub's servers (.github/workflows/source-check.yml), because the cloud workspace can't reach most Irish
government sites. For each page it records: does it answer, does robots.txt allow us, the page title, links to
its terms/copyright/legal pages, and sentences in those terms about copying or automated access. It also lists
data.gov.ie parking datasets (licence, formats, last change) and counts OpenStreetMap car parks in Ireland.

    python3 scripts/source_check.py               # print everything and write docs/ireland-living/source-check.md
    python3 scripts/source_check.py --self-test   # offline tests of the helpers

Page text goes only to the run log (for review), never into the repo: we store facts, not other sites' content.
"""
import datetime as dt
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from stamps_check import fetch, main_text  # noqa: E402  (same fetch and text extraction the site already uses)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs/ireland-living/source-check.md"
BOT = "malavnaik.com source checker"  # the name robots.txt rules are checked against (plus "*")

PAGES = {
    "Cost Rental listings": [
        "https://www.affordablehomes.ie/",
        "https://www.housingagency.ie/housing-information/cost-rental",
        "https://lda.ie/homes/lda-cost-rental",
        "https://www.tuathhousing.ie/cost-rental",
        "https://www.cluid.ie/cost-rental/",
        "https://www.respond.ie/cost-rental/",
        "https://www.circlevha.ie/cost-rental/",
        "https://www.oaklee.ie/how-to-apply-for-cost-rental",
        "https://www.dublincity.ie/housing/housing-supports/starter-homes-programme/cost-rental-scheme",
        "https://www.fingal.ie/Housing/CostRental",
        "https://www.sdcc.ie/en/services/housing/cost-rental-homes/",
        "https://www.corkcoco.ie/en/resident/housing/cost-rental-schemes",
    ],
    "Cost Rental rules": [
        "https://www.gov.ie/en/service/32911-cost-rental-homes/",
        "https://www.gov.ie/en/press-release/18146-new-income-eligibility-limits-for-affordable-cost-rental-take-effect/",
        "https://www.citizensinformation.ie/en/housing/renting-a-home/cost-rental-housing/",
        "https://www.irishstatutebook.ie/eli/2021/si/755/made/en/print",
        "https://www.irishstatutebook.ie/eli/2023/si/374/made/en/print",
        "https://www.irishstatutebook.ie/eli/2025/si/306/made/en/print",
    ],
    "Competitors": ["https://costrentalradar.ie/", "https://costrentalwatch.ie/"],
    "Parking rules": [
        "https://www.dublincity.ie/residential/find-parking-dublin-city/dublin-city-parking-control-bye-laws",
        "https://www.dublincity.ie/travel-and-transport/parking-dublin-city/pay-and-display-parking",
        "https://www.nationaltransport.ie/planning-and-investment/transport-investment/park-and-ride-investment-programme/",
    ],
    "Map and service terms": [
        "https://operations.osmfoundation.org/policies/tiles/",
        "https://github.com/CartoDB/basemap-styles",
        "https://openfreemap.org/tos/",
        "https://www.goatcounter.com/help/sessions",
        "https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features",
    ],
}
TERMS_LINK = re.compile(r"(?i)terms|copyright|legal|disclaimer|conditions|re-?use|privacy|accessibility statement")
TERMS_SENTENCE = re.compile(r"(?i)[^.\n]*\b(copy|copying|reproduc\w*|re-?use|automat\w*|scrap\w*|crawl\w*|robot\w*|"
                            r"commercial|permission|licen[cs]e\w*|database|extract\w*|all rights reserved)\b[^.\n]*[.\n]")
CKAN = "https://data.gov.ie/api/3/action/package_search?q={q}&rows=100"
CKAN_IDS = ["parking-meters-location-tariffs-and-zones-in-dublin-city", "esb-ev-public-charging-network",
            "parking-meters-dlr", "multi-story-car-parking-space-availability"]  # looked up by name as well
AMEND_LINK = re.compile(r'href="([^"]*(?:isbc|amend|affect)[^"]*)"', re.I)  # Statute Book "Amendments" links
OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
OSM_COUNTS = {  # label: Overpass filter, counted inside the Republic of Ireland
    "all car parks": '["amenity"="parking"]',
    "fee=no": '["amenity"="parking"]["fee"="no"]',
    "fee=yes": '["amenity"="parking"]["fee"="yes"]',
    "fee not tagged": '["amenity"="parking"][!"fee"]',
    "fee=no and access=customers": '["amenity"="parking"]["fee"="no"]["access"="customers"]',
    "fee=no and access=private": '["amenity"="parking"]["fee"="no"]["access"="private"]',
    "fee=no with maxstay": '["amenity"="parking"]["fee"="no"]["maxstay"]',
    "with fee:conditional": '["amenity"="parking"]["fee:conditional"]',
    "with check_date": '["amenity"="parking"]["check_date"]',
    "park_ride tagged": '["amenity"="parking"]["park_ride"]["park_ride"!="no"]',
    "Dublin area (bounding box): all car parks": '["amenity"="parking"](53.20,-6.55,53.64,-6.04)',
    "Dublin area (bounding box): fee=no": '["amenity"="parking"]["fee"="no"](53.20,-6.55,53.64,-6.04)',
}


def title_of(html):
    m = re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
    return re.sub(r"\s+", " ", m.group(1)).strip()[:120] if m else ""


def terms_links(html, base):
    """Links whose text or address looks like terms/copyright/legal pages, made absolute, same site only."""
    host = urllib.parse.urlsplit(base).netloc
    out = []
    for href, text in re.findall(r'<a\b[^>]*href="([^"#]+)"[^>]*>(.*?)</a>', html, re.S | re.I):
        text = re.sub(r"<[^>]+>|\s+", " ", text).strip()
        url = urllib.parse.urljoin(base, href)
        if TERMS_LINK.search(text + " " + href) and urllib.parse.urlsplit(url).netloc == host and url not in out:
            out.append(url)
    return out[:6]


def robots_verdict(url):
    parts = urllib.parse.urlsplit(url)
    robots = f"{parts.scheme}://{parts.netloc}/robots.txt"
    status, _, body = fetch(robots)
    if status != "ok":
        return f"robots.txt not readable ({body[:40]})"
    rp = urllib.robotparser.RobotFileParser()
    rp.parse(body.splitlines())
    ok = rp.can_fetch(BOT, url) and rp.can_fetch("*", url)
    delay = rp.crawl_delay("*")
    return ("allowed" if ok else "DISALLOWED") + (f", crawl-delay {delay}s" if delay else "")


def overpass_count(flt):
    inside = "" if flt.endswith(")") else "(area.a)"  # a bounding box replaces the whole-country area
    q = f'[out:json][timeout:120];area["ISO3166-1"="IE"][admin_level=2]->.a;nwr{flt}{inside};out count;'
    for server in OVERPASS:
        try:
            req = urllib.request.Request(server, data=urllib.parse.urlencode({"data": q}).encode(),
                                         headers={"User-Agent": BOT + " (+https://malavnaik.com/contact/)"})
            with urllib.request.urlopen(req, timeout=180) as r:
                tags = json.loads(r.read())["elements"][0]["tags"]
                return int(tags["total"])
        except Exception as e:  # try the next server
            err = f"{type(e).__name__}: {e}"
    return f"no answer ({err[:60]})"


def main():
    lines = [f"# Source check — {dt.date.today()}", "",
             "Made by `scripts/source_check.py` on GitHub's servers. Facts only; page text is in the run log, not here.", ""]
    for group, urls in PAGES.items():
        lines += [f"## {group}", "", "| Page | Answer | Title | robots.txt | Terms-type links |", "|---|---|---|---|---|"]
        notes = []
        for url in urls:
            status, final, body = fetch(url)
            ok = status == "ok"
            links = terms_links(body, final) if ok else []
            lines.append(f"| {url} | {'ok' if ok else body[:40]}{' → ' + final if ok and final != url else ''} | "
                         f"{title_of(body) if ok else ''} | {robots_verdict(url)} | {'<br>'.join(links)} |")
            print(f"\n===== PAGE {url} ({status}) =====\n{main_text(body)[:8000] if ok else body}")
            if ok and "irishstatutebook" in url:
                for link in dict.fromkeys(AMEND_LINK.findall(body)):
                    s3, _, b3 = fetch(urllib.parse.urljoin(final, link))
                    print(f"\n===== AMENDMENTS {link} ({s3}) =====\n{main_text(b3)[:4000] if s3 == 'ok' else b3}")
            for t in links:
                if not re.search(r"(?i)terms|copyright|legal|conditions|re-?use", t):
                    continue
                s2, f2, b2 = fetch(t)
                if s2 == "ok":
                    text = main_text(b2)
                    hits = [m.group(0).strip() for m in TERMS_SENTENCE.finditer(text)][:12]
                    print(f"\n===== TERMS {t} =====\n{text[:12000]}")
                    if hits:
                        notes.append(f"- **{t}**\n" + "\n".join(f"  - “{h[:300]}”" for h in hits))
        if notes:
            lines += ["", "**Sentences about copying, reuse or automated access found in those terms pages:**", ""] + notes
        lines.append("")

    lines += ["## data.gov.ie parking-related datasets", "", "| Dataset | Publisher | Licence | Modified | Formats |",
              "|---|---|---|---|---|"]
    for q in ("parking", "car+park", "park+and+ride", "electric+vehicle+charging", "ev+charging") + tuple(CKAN_IDS):
        named = q in CKAN_IDS
        status, _, body = fetch(f"https://data.gov.ie/api/3/action/package_show?id={q}" if named else CKAN.format(q=q))
        if status != "ok":
            lines.append(f"| {'dataset' if named else 'search'} '{q}' failed: {body[:60]} | | | | |")
            continue
        result = json.loads(body)["result"]
        for p in [result] if named else result["results"]:
            row = (f"| [{p['title'][:70]}](https://data.gov.ie/dataset/{p['name']}) | {(p.get('organization') or {}).get('title', '')} | "
                   f"{p.get('license_id', '')} | {p.get('metadata_modified', '')[:10]} | "
                   f"{', '.join(sorted({(r.get('format') or '?').upper() for r in p.get('resources', [])}))} |")
            if row not in lines:
                lines.append(row)
            print(f"\n===== DATASET {p['name']} =====")
            for r in p.get("resources", []):
                print(f"  {r.get('format')} | {r.get('last_modified') or r.get('created')} | {r.get('name')} | {r.get('url')}")

    lines += ["", "## OpenStreetMap car parks (Overpass counts)", "", "| What | Count |", "|---|---|"]
    for label, flt in OSM_COUNTS.items():
        time.sleep(20)  # Overpass allows a couple of queries at a time; spacing them avoids "too busy" answers
        n = overpass_count(flt)
        lines.append(f"| {label} | {n} |")
        print(f"OSM {label}: {n}")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"\nWrote {OUT.relative_to(ROOT)}")


def self_test():
    html = ('<title> Cost  Rental </title><a href="/terms-of-use">Terms</a><a href="https://x.ie/about">About</a>'
            '<a href="https://other.ie/terms">Terms elsewhere</a><a href="/copyright-notice">©</a>')
    assert title_of(html) == "Cost Rental"
    assert terms_links(html, "https://x.ie/rent/") == ["https://x.ie/terms-of-use", "https://x.ie/copyright-notice"]
    text = "You may not copy this content. Opening hours are 9-5. Automated access is prohibited."
    found = [m.group(0).strip() for m in TERMS_SENTENCE.finditer(text)]
    assert found == ["You may not copy this content.", "Automated access is prohibited."], found
    print("source_check self-test passed")


if __name__ == "__main__":
    self_test() if "--self-test" in sys.argv else main()
