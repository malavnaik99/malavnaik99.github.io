"""Builds the data for the Irish Rent Reality Check (malavnaik.com/rent/).

Downloads CSO table RIH02 (RTB average monthly rent of new tenancies, per half-year), cleans it the same way as
github.com/malavnaik99/irish-rents-dataset/clean.py, and CSO table DEA05 (median weekly earnings by county),
checks both, and only then writes:
  data/rent/rents.json   every place's rent per half-year, for "all bedrooms" and 1, 2, 3 and 4+ beds,
                         plus each county's typical pay and estimated take-home pay ("income")
  data/rent/meta.json    source, licence, latest half-year and the date the data last changed
  rent/<county>/index.html  one page per county: key facts, tables, neighbours, FAQ (regenerated every run)
  _data/rent_summary.json   one row per county, for the /rent/ hub's table and answers (regenerated every run)

If any check fails, nothing is written and the script exits with an error (the workflow then fails and opens an issue).

  python3 scripts/rent_build.py               download from the CSO and build
  python3 scripts/rent_build.py --source F --earnings G   build from saved copies of RIH02 and DEA05 (JSON-stat)
  python3 scripts/rent_build.py --pages-only  rewrite the pages from the saved data/rent files, no download
  python3 scripts/rent_build.py --self-test   quick checks of the code itself, no download
"""
import argparse
import datetime
import html
import itertools
import json
import os
import re
import statistics
import sys
import urllib.request

API = "https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/{}/JSON-stat/2.0/en"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "data", "rent")

# Same county list as clean.py.
COUNTIES = {"Carlow", "Cavan", "Clare", "Cork", "Donegal", "Dublin", "Galway", "Kerry", "Kildare", "Kilkenny",
            "Laois", "Leitrim", "Limerick", "Longford", "Louth", "Mayo", "Meath", "Monaghan", "Offaly", "Roscommon",
            "Sligo", "Tipperary", "Waterford", "Westmeath", "Wexford", "Wicklow"}
# Bedroom categories shown on the page. "1 to 2 bed" and "1 to 3 bed" are left out: they overlap the others.
BEDS = {"All bedrooms": "all", "One bed": "1", "Two bed": "2", "Three bed": "3", "Four plus bed": "4"}
DIMS = {"HalfYear", "Number of Bedrooms", "Property Type", "Location"}  # the columns we expect from the CSO
TYPES = ["Apartment", "Detached house", "Semi detached house", "Terrace house", "Other flats"]  # county pages' type table
# Counties that share a land border (Republic of Ireland only). The self-test checks every pair goes both ways.
NEIGHBOURS = {
    "Carlow": ["Kildare", "Wicklow", "Wexford", "Kilkenny", "Laois"],
    "Cavan": ["Leitrim", "Longford", "Westmeath", "Meath", "Monaghan"],
    "Clare": ["Galway", "Tipperary", "Limerick"],
    "Cork": ["Kerry", "Limerick", "Tipperary", "Waterford"],
    "Donegal": ["Leitrim"],
    "Dublin": ["Meath", "Kildare", "Wicklow"],
    "Galway": ["Mayo", "Roscommon", "Offaly", "Tipperary", "Clare"],
    "Kerry": ["Cork", "Limerick"],
    "Kildare": ["Dublin", "Meath", "Offaly", "Laois", "Carlow", "Wicklow"],
    "Kilkenny": ["Carlow", "Laois", "Tipperary", "Waterford", "Wexford"],
    "Laois": ["Offaly", "Kildare", "Carlow", "Kilkenny", "Tipperary"],
    "Leitrim": ["Donegal", "Sligo", "Roscommon", "Longford", "Cavan"],
    "Limerick": ["Clare", "Tipperary", "Cork", "Kerry"],
    "Longford": ["Leitrim", "Roscommon", "Westmeath", "Cavan"],
    "Louth": ["Meath", "Monaghan"],
    "Mayo": ["Galway", "Roscommon", "Sligo"],
    "Meath": ["Louth", "Monaghan", "Cavan", "Westmeath", "Offaly", "Kildare", "Dublin"],
    "Monaghan": ["Cavan", "Meath", "Louth"],
    "Offaly": ["Westmeath", "Meath", "Kildare", "Laois", "Tipperary", "Galway", "Roscommon"],
    "Roscommon": ["Sligo", "Leitrim", "Longford", "Westmeath", "Offaly", "Galway", "Mayo"],
    "Sligo": ["Mayo", "Roscommon", "Leitrim"],
    "Tipperary": ["Galway", "Offaly", "Laois", "Kilkenny", "Waterford", "Cork", "Limerick", "Clare"],
    "Waterford": ["Cork", "Tipperary", "Kilkenny", "Wexford"],
    "Westmeath": ["Meath", "Cavan", "Longford", "Roscommon", "Offaly"],
    "Wexford": ["Wicklow", "Carlow", "Kilkenny", "Waterford"],
    "Wicklow": ["Dublin", "Kildare", "Carlow", "Wexford"],
}
RULE = 0.30  # "rent under 30% of take-home pay", a common budgeting rule of thumb, used for "what salary do I need"

# ---- Tax rates for a single PAYE employee, by the date they start. ADD NEXT YEAR'S ONCE A YEAR after the Budget (the
# build warns in January if they are missing). The build picks the set in force today, so rates can go in early. ----
# 2026: checked Nov 2026 on revenue.ie (USC standard rates, Budget 2026 summary) and gov.ie (PRSI Class A rates).
TAX_2026 = {
    "year": 2026,
    "band": 44_000, "low": 0.20, "high": 0.40,           # income tax: 20% up to the standard rate band, 40% above
    "credits": 4_000,                                     # personal tax credit €2,000 + employee (PAYE) credit €2,000
    # For the Cost Rental checker's gross-pay estimate (assets/cost-rental.js paye()): married couples and civil
    # partners taxed jointly get a €53,000 band, plus up to €35,000 more (never more than the lower earner's income),
    # and a €4,000 personal credit; each earner keeps the €2,000 employee credit. USC and PRSI stay per person.
    # 2026 figures, unchanged by Budget 2026 (Revenue "Tax rates, bands and reliefs"; checked 8 December 2026).
    "band_married": 53_000, "band_married_extra": 35_000,
    "credit_personal": 2_000, "credit_married": 4_000, "credit_employee": 2_000,
    "usc_exempt": 13_000,                                 # no USC at all if yearly income is €13,000 or less
    "usc": [(12_012, 0.005), (28_700, 0.02), (70_044, 0.03), (None, 0.08)],  # (band ends at €, rate)
    "prsi": 0.0435,                                       # Class A employee rate from 1 October 2026
}
# 2027: Department of Finance, "Budget 2027: Tax Policy Changes", sections on income tax and USC, and Table 2 note 2 for PRSI
# (assets.gov.ie/static/documents/c6792805/20261012_Budget_2027_Tax_Policy_Changes_Book.pdf); checked 23 December 2026.
TAX_2027 = {**TAX_2026, "year": 2027, "band": 46_500, "credits": 4_250, "band_married": 55_500, "band_married_extra": 37_500,
            "credit_personal": 2_125, "credit_married": 4_250, "credit_employee": 2_125,
            "usc": [(12_012, 0.005), (30_300, 0.02), (70_044, 0.03), (None, 0.08)]}
TAX_FROM = {"2026-01-01": TAX_2026, "2027-01-01": TAX_2027, "2027-10-01": {**TAX_2027, "prsi": 0.045}}


def tax_on(day):
    """The tax rates in force on an ISO date."""
    return TAX_FROM[max(d for d in TAX_FROM if d <= day)]


TAX = tax_on(datetime.date.today().isoformat())  # the deploy also exports this for the Cost Rental checker


def tax_text(t):
    """The rates in words, for "How this is worked out" on /rent/, so the words can't drift from the sums."""
    pc = lambda r: f"{r * 100:g}%"
    usc = [pc(r) for _, r in t["usc"]]
    return (f"at {t['year']} rates: income tax {pc(t['low'])} up to €{t['band']:,} and {pc(t['high'])} above, minus €{t['credits']:,} of "
            f"tax credits; USC {', '.join(usc[:-1])} and {usc[-1]} bands; PRSI {pc(t['prsi'])}.")


def take_home_monthly(weekly, t=TAX):
    """Estimated monthly take-home pay of a single PAYE employee earning `weekly` gross, at the rates in `t`."""
    # shortcut: skips the PRSI credit for €352–€424 a week; fine while every county median is far above it.
    check(weekly > 424, f"Weekly pay €{weekly} is in the PRSI-credit range; take_home_monthly() needs updating.")
    year = weekly * 52
    tax = max(0, min(year, t["band"]) * t["low"] + max(0, year - t["band"]) * t["high"] - t["credits"])
    usc, start = 0, 0
    if year > t["usc_exempt"]:
        for end, rate in t["usc"]:
            top = year if end is None else min(year, end)
            usc += max(0, top - start) * rate
            start = end or start
    return (year - tax - usc - year * t["prsi"]) / 12


def salary_needed(rent):
    """Gross yearly pay (to the nearest €500) whose estimated take-home keeps `rent` at RULE of take-home pay."""
    want, lo, hi = rent / RULE, 425.0, 20_000.0
    check(take_home_monthly(lo) < want < take_home_monthly(hi), f"Rent €{rent} is outside what salary_needed() handles.")
    for _ in range(60):  # take-home rises with pay, so halve the range until it pins the weekly pay
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if take_home_monthly(mid) < want else (lo, mid)
    return round(hi * 52 / 500) * 500


def earnings_by_county(table, previous_meta=None):
    """CSO DEA05: median weekly earnings, both sexes, 15+, latest year, for each county. Raises CheckFailed."""
    names, rows = read_jsonstat(table)
    check({"Statistic", "Year", "Sex", "County", "Age Group"} <= set(names), f"DEA05's columns changed: {names}.")
    year = max(r["Year"] for r in rows if r["value"] not in (None, ""))
    if previous_meta and previous_meta.get("earnings_year"):
        check(year >= previous_meta["earnings_year"], f"The earnings year went backwards to {year}.")
    pay = {r["County"].replace("Co. ", ""): float(r["value"]) for r in rows
           if r["Year"] == year and r["Statistic"] == "Median Weekly Earnings" and r["Sex"] == "Both sexes"
           and r["Age Group"] == "15 years and over" and r["value"] not in (None, "")}
    check(COUNTIES <= set(pay), f"DEA05 has no {year} median pay for: {sorted(COUNTIES - set(pay))}.")
    bad = {c: v for c, v in pay.items() if not 300 <= v <= 3000}
    check(not bad, f"Median weekly pay outside €300–€3,000: {bad}.")
    if datetime.date.today().year > TAX["year"]:
        # GitHub shows this as a yellow warning; the refresh workflow turns it into an issue.
        print(f"::warning::The tax rates in scripts/rent_build.py are for {TAX['year']}. Add TAX_{datetime.date.today().year} for "
              f"{datetime.date.today().year} (see docs/rent-tool-runbook.md).")
    rates = json.load(open(os.path.join(ROOT, "_data", "ireland_rates.json"), encoding="utf-8"))
    if datetime.date.today().year > rates["year"]:  # the Rent Tax Credit and minimum wage pages read this file
        print(f"::warning::_data/ireland_rates.json (Rent Tax Credit, minimum wage) is for {rates['year']}. Update it for "
              f"{datetime.date.today().year} from the official sources it links to (see MAINTENANCE.md).")
    counties = {c: {"weekly": round(pay[c], 2), "take_home": round(take_home_monthly(pay[c]))} for c in sorted(COUNTIES)}
    return {"table": "DEA05", "year": year, "tax_year": TAX["year"], "tax_text": tax_text(TAX), "counties": counties}


class CheckFailed(Exception):
    """A data check failed: the message says, in plain English, what is wrong."""


def check(ok, message):
    if not ok:
        raise CheckFailed(message)


def read_jsonstat(d):
    """Turn a JSON-stat 2.0 table into rows: one dict per cell, with 'value' None where nothing was published."""
    ids = d["id"]
    names, labels = [], []
    for k in ids:
        dim = d["dimension"][k]
        idx = dim["category"]["index"]
        order = sorted(idx, key=idx.get) if isinstance(idx, dict) else idx
        names.append(dim.get("label", k))
        labels.append([dim["category"]["label"][o] for o in order])
    values = d["value"]
    if isinstance(values, dict):  # JSON-stat may list only the filled cells
        values = [values.get(str(i)) for i in range(len(list(itertools.product(*labels))))]
    cells = list(itertools.product(*labels))
    check(len(cells) == len(values), f"The table's size doesn't add up ({len(cells)} cells, {len(values)} values).")
    return names, [dict(zip(names, c), value=v) for c, v in zip(cells, values)]


def level(name):
    """Same rule as clean.py: county by name, 'X, Y' is a smaller area, anything else a town or Dublin district."""
    if name in COUNTIES:
        return "county"
    return "area" if "," in name else "town"


def county_of(name):
    """'Tullow, Carlow' -> Carlow; 'Artane, Dublin 5' -> Dublin; 'Galway City' -> Galway; 'Dublin 6W' -> Dublin."""
    word = name.rsplit(",", 1)[-1].strip().split(" ")[0]
    check(word in COUNTIES, f"Couldn't tell which county '{name}' is in. Add a rule for it in county_of().")
    return word


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def build(table, earnings, previous_meta=None):
    """Clean and check the CSO table. Returns (rents, meta) or raises CheckFailed."""
    names, rows = read_jsonstat(table)
    check(DIMS <= set(names), f"The CSO table's columns changed. Expected {sorted(DIMS)}, got {names}.")
    check(next(iter(table["dimension"]["STATISTIC"]["category"]["label"].values())) == "RTB Average Monthly Rent Report",
          "The CSO table no longer holds the 'RTB Average Monthly Rent Report'.")

    # clean.py step 2: an empty cell means "not published" (too few tenancies), never zero, so drop it.
    pub = []
    for r in rows:
        v = r["value"]
        if v is None or v == "":
            continue
        r["value"] = float(v)
        r["Location"] = r["Location"].strip()
        pub.append(r)

    # clean.py step 5 checks: one row per half-year, place, bedrooms and property type; rents between €50 and €20,000.
    keys = {(r["HalfYear"], r["Location"], r["Number of Bedrooms"], r["Property Type"]) for r in pub}
    check(len(keys) == len(pub), "Some rents appear twice for the same half-year, place, bedrooms and property type.")
    bad = [r for r in pub if not 50 <= r["value"] <= 20000]
    check(not bad, f"{len(bad)} rents are outside €50–€20,000, e.g. {bad[:1]}.")
    check(150_000 <= len(pub) <= 600_000, f"The table has {len(pub):,} published rents; expected 150,000–600,000.")
    if previous_meta:
        check(len(pub) >= previous_meta["rows"] * 0.98,
              f"The table shrank from {previous_meta['rows']:,} to {len(pub):,} published rents.")

    periods = sorted({r["HalfYear"] for r in rows})
    check(all(re.fullmatch(r"\d{4}H[12]", p) for p in periods), f"Unexpected half-year labels: {periods[-3:]}.")
    latest = max(r["HalfYear"] for r in pub)
    if previous_meta:
        check(latest >= previous_meta["latest_period"],
              f"The latest half-year went backwards, from {previous_meta['latest_period']} to {latest}.")
    periods = [p for p in periods if p <= latest]  # ignore any future half-year the CSO lists before filling it

    # The page uses "All property types" and five bedroom categories (all, 1, 2, 3, 4+).
    col = {p: i for i, p in enumerate(periods)}
    rent, places = {}, {}
    for r in pub:
        if r["Property Type"] != "All property types" or r["Number of Bedrooms"] not in BEDS:
            continue
        name = r["Location"]
        pid = slug(name)
        places.setdefault(pid, {"id": pid, "name": name, "county": county_of(name), "level": level(name)})
        check(places[pid]["name"] == name, f"Two places share the web address '{pid}'.")
        series = rent.setdefault(pid, {}).setdefault(BEDS[r["Number of Bedrooms"]], [None] * len(periods))
        series[col[r["HalfYear"]]] = round(r["value"])

    # Each county's latest rent by property type (all bedrooms), for the county pages.
    types = {}
    for r in pub:
        if r["Location"] in COUNTIES and r["HalfYear"] == latest and r["Number of Bedrooms"] == "All bedrooms" \
                and r["Property Type"] in TYPES:
            types.setdefault(slug(r["Location"]), {})[r["Property Type"]] = round(r["value"])

    # No sudden empty data: every county must have an "all bedrooms" rent for the latest half-year, in a sane range.
    counties = [p for p in places.values() if p["level"] == "county"]
    check(len(counties) == 26, f"Expected 26 counties, found {len(counties)}.")
    check(400 <= len(places) <= 600, f"Expected 400–600 places, found {len(places)}.")
    for c in counties:
        v = rent[c["id"]].get("all", [None])[-1]
        check(v is not None, f"{c['name']} has no rent for {latest}: the latest data looks incomplete.")
        check(300 <= v <= 6000, f"{c['name']}'s average rent for {latest} is €{v}, outside €300–€6,000.")

    out = {
        "periods": periods,
        "places": sorted(places.values(), key=lambda p: (p["county"], p["level"] != "county", p["name"])),
        "rent": {pid: rent[pid] for pid in sorted(rent)},
        "types": {c: types[c] for c in sorted(types)},
        "income": earnings_by_county(earnings, previous_meta),
    }
    meta = {
        "source": "CSO table RIH02, RTB Average Monthly Rent Report (Residential Tenancies Board)",
        "source_url": "https://data.cso.ie/table/RIH02",
        "licence": "CC BY 4.0",
        "licence_url": "https://creativecommons.org/licenses/by/4.0/",
        "cso_updated": table.get("updated", "")[:10],
        "latest_period": latest,
        "rows": len(pub),
        "places": len(places),
        "earnings_source": "CSO table DEA05, median weekly earnings by county (Distribution of Earnings by Gender and County)",
        "earnings_url": "https://data.cso.ie/table/DEA05",
        "earnings_year": out["income"]["year"],
        "tax_year": TAX["year"],
    }
    return out, meta


def write(out, meta):
    """Write the files only if the data changed; 'last_updated' is the date it last changed."""
    os.makedirs(OUT, exist_ok=True)
    text = json.dumps(out, separators=(",", ":"), ensure_ascii=False)
    path = os.path.join(OUT, "rents.json")
    if os.path.exists(path) and open(path, encoding="utf-8").read() == text:
        print("No change: the CSO data is the same as last time, so nothing was written.")
        return False
    meta["last_updated"] = datetime.date.today().isoformat()
    for name, body in [("rents.json", text), ("meta.json", json.dumps(meta, indent=1, ensure_ascii=False) + "\n")]:
        tmp = os.path.join(OUT, name + ".tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(body)
        os.replace(tmp, os.path.join(OUT, name))  # swap in whole, so a crash never leaves half a file
    print(f"Updated: {meta['rows']:,} rents, {meta['places']} places, latest {meta['latest_period']}.")
    return True


# ---- County pages (/rent/galway/ etc.): written from the checked data, so they always match the tool ----
def when(p):
    return ("January–June " if p.endswith("1") else "July–December ") + p[:4]


def ordinal(n):
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def change(s, i, years):
    """'up €869 (67%)' between half-year i and the same half-year `years` earlier, or None if either is missing."""
    j = i - 2 * years
    if j < 0 or s[j] is None:
        return None
    d, pct = s[i] - s[j], round((s[i] / s[j] - 1) * 100)
    return f"{'up' if d >= 0 else 'down'} €{abs(d):,} ({abs(pct)}%)"


def nice_date(iso):
    d = datetime.date.fromisoformat(iso[:10])
    return f"{d.day} {d:%B %Y}"


def pct_text(p):
    return "–" if p is None else f"{'+' if p >= 0 else '−'}{abs(p)}%"


def coverage(P):
    """schema.org temporalCoverage for the half-years in P, e.g. '2008-01/2025-12'."""
    return f"{P[0][:4]}-{'01' if P[0].endswith('1') else '07'}/{P[-1][:4]}-{'06' if P[-1].endswith('1') else '12'}"


def summary(out, meta):
    """One row per county, most expensive first. The /rent/ hub (via _data/rent_summary.json) and the county pages read it."""
    P, rent, inc = out["periods"], out["rent"], out["income"]
    rows = []
    for c in sorted(COUNTIES):
        s = rent[slug(c)]["all"]  # build() checked every county has a rent for the latest half-year
        now, prev = s[-1], (s[-3] if len(s) > 2 else None)
        pay = inc["counties"][c]
        rows.append({"name": c, "id": slug(c), "rent": now, "rent_eur": f"€{now:,}",
                     "change_pct": round((now / prev - 1) * 100) if prev else None,
                     "weekly_pay": pay["weekly"], "take_home": pay["take_home"],
                     "share_pct": round(now / pay["take_home"] * 100)})
    rows.sort(key=lambda r: (-r["rent"], r["name"]))
    for k, r in enumerate(rows, 1):
        r["rank"] = k
    updated = nice_date(meta.get("cso_updated") or meta["last_updated"])
    return {"latest_period": P[-1], "latest_label": when(P[-1]), "year": P[-1][:4],
            "data_updated": updated, "data_updated_iso": meta.get("cso_updated") or meta["last_updated"], "temporal_coverage": coverage(P),
            "earnings_year": inc["year"], "tax_year": inc["tax_year"],
            "median_rent": round(statistics.median(r["rent"] for r in rows)),
            "median_eur": f"€{round(statistics.median(r['rent'] for r in rows)):,}", "counties": rows,
            "faq": hub_faq(rows, when(P[-1]), updated, national())}


def national():
    """The RTB's national average for new tenancies (_data/rent_national.json, from scripts/rent_national.py), or None."""
    path = os.path.join(ROOT, "_data", "rent_national.json")
    return json.load(open(path, encoding="utf-8")) if os.path.exists(path) else None


def hub_faq(rows, period, updated, nat=None):
    """FAQ for the /rent/ hub (shown by _includes/faq.html, FAQPage schema from the same list). Answers are Markdown."""
    by, top, low = {r["name"]: r for r in rows}, rows[0], rows[-1]
    d = by["Dublin"]
    first = [{"q": "What is the average rent in Ireland?",
              "a": f"{nat['rent_eur']} a month for a new tenancy in {nat['label']}, {'up' if nat['yoy_pct'] >= 0 else 'down'} "
                   f"{abs(nat['yoy_pct'])}% on a year, according to the [RTB/ESRI Rent Index]({nat['report_url']}) "
                   f"(the RTB's national standardised average, which adjusts for the mix of homes let). "
                   f"The cheapest county for new rents is {low['name']} and the most expensive is {top['name']}."}] if nat else []
    return first + [
        {"q": "What is the average rent in Dublin?",
         "a": f"{d['rent_eur']} a month for a new tenancy in {period}, averaged over all homes (RTB figures published by the CSO). "
              f"[Rent in Dublin by bedrooms, property type and area](/rent/dublin/)."},
        {"q": "Which county is the cheapest to rent in Ireland?",
         "a": f"{low['name']}, where the average new rent is {low['rent_eur']} a month ({period}). "
              f"The most expensive county is {top['name']}, at {top['rent_eur']}."},
        {"q": "Where does this rent data come from?",
         "a": "From the Residential Tenancies Board's average monthly rent for new tenancies, published by the Central Statistics Office "
              "in [table RIH02](https://data.cso.ie/table/RIH02). Pay figures are median weekly earnings by county from "
              "[CSO table DEA05](https://data.cso.ie/table/DEA05). Both are licensed CC BY 4.0."},
        {"q": "How often is the rent data updated?",
         "a": f"The RTB publishes an average for each half-year. This site checks the CSO for new figures every week and updates itself "
              f"when they change. The latest figures are for {period}; the CSO last updated them on {updated}."},
        {"q": "Is this what every tenant pays?",
         "a": "No. These are averages for new tenancies only. People in long-running tenancies usually pay less, "
              "and the figures are not adjusted for inflation."},
    ]


def county_page(c, out, meta, summ):
    P, rent, e = out["periods"], out["rent"], html.escape
    by = {r["name"]: r for r in summ["counties"]}
    me, cid, inc = by[c], slug(c), out["income"]["counties"][c]
    s, i = rent[cid]["all"], len(P) - 1
    now, period, yr = s[i], when(P[i]), P[i][:4]
    ch1, ch10 = change(s, i, 1), change(s, i, 10)
    share, salary, med = me["share_pct"], salary_needed(now), summ["median_rent"]
    nbrs = sorted((by[n] for n in NEIGHBOURS[c]), key=lambda r: (-r["rent"], r["name"]))
    close = min(nbrs, key=lambda r: (abs(r["rent"] - now), r["name"]))  # the most interesting "is it cheaper than…"
    source = (f'Data updated: <time datetime="{summ["data_updated_iso"]}">{summ["data_updated"]}</time> · latest figures: {period} · Source: RTB via CSO (<a href="https://data.cso.ie/table/RIH02">RIH02</a>), '
              f'earnings CSO (<a href="https://data.cso.ie/table/DEA05">DEA05</a>) · '
              f'Licence <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>')

    # ---- FAQ: every answer is worked out from the data above ----
    faq = [(f"What is the average rent in {c}?",
            f"€{now:,} a month for a new tenancy in {period}, averaged over all homes (RTB figures published by the CSO).")]
    if ch1:
        faq.append((f"Is rent going up in {c}?",
                    f"{'Yes' if s[i] > s[i - 2] else 'No'}: the average new rent is {ch1} on a year earlier"
                    + (f", and {ch10} on ten years earlier." if ch10 else ".")))
    n, nr = close["name"], close["rent"]
    faq.append((f"Is {c} cheaper than {n}?",
                f"Yes. The average new rent is €{now:,} a month in {c} and €{nr:,} in {n}, so {c} is €{nr - now:,} a month cheaper ({period})."
                if now < nr else
                f"No. The average new rent is €{now:,} a month in {c} and €{nr:,} in {n}, so {c} is €{now - nr:,} a month dearer ({period})."
                if now > nr else f"They are the same: the average new rent is €{now:,} a month in both ({period})."))
    faq.append((f"What salary do I need to rent in {c}?",
                f"About €{salary:,} a year before tax, for one person paying the average new rent of €{now:,} a month. "
                f"That keeps rent to {round(RULE * 100)}% of take-home pay, a common budgeting rule of thumb "
                f"(estimated at {out['income']['tax_year']} Irish tax rates for a single PAYE employee)."))
    faq.append((f"How much of a typical wage goes on rent in {c}?",
                f"About {share}%. Median pay in Co. {c} is €{inc['weekly']:,.2f} a week before tax ({out['income']['year']}, CSO), "
                f"roughly €{inc['take_home']:,} a month after tax, and the average new rent is €{now:,} a month."))

    beds = "".join(
        f"<tr><td>{label}</td><td>{'€{:,}'.format(v[-1]) if v and v[-1] is not None else '–'}</td></tr>"
        for key, label in [("all", "All homes"), ("1", "1 bed"), ("2", "2 beds"), ("3", "3 beds"), ("4", "4+ beds")]
        for v in [rent[cid].get(key)])
    types = out.get("types", {}).get(cid, {})
    type_rows = "".join(f"<tr><td>{t.replace('Semi detached', 'Semi-detached').replace('Terrace house', 'Terraced house')}</td>"
                        f"<td>{'€{:,}'.format(types[t]) if t in types else '–'}</td></tr>" for t in TYPES)
    areas = []
    for p in out["places"]:
        a = rent[p["id"]].get("all", [])
        k = max((k for k, v in enumerate(a) if v is not None), default=-1)
        if p["county"] == c and p["level"] != "county" and k >= len(P) - 5:  # same 2-year rule as the finder
            areas.append((a[k], p, P[k]))
    rows = "".join(f'<tr><td><a href="/rent/{p["id"]}/">{e(p["name"])}</a></td><td>€{v:,}</td><td>{when(w)}</td></tr>'
                   for v, p, w in sorted(areas, key=lambda r: (-r[0], r[1]["name"])))
    cmp_rows = "".join(
        f'<tr><td>{"<strong>" + e(r["name"]) + "</strong>" if r is me else f"""<a href="/rent/{r["id"]}/">{e(r["name"])}</a>"""}</td>'
        f'<td>€{r["rent"]:,}</td><td>{pct_text(r["change_pct"])}</td><td>{r["share_pct"]}%</td></tr>'
        for r in sorted(nbrs + [me], key=lambda r: (-r["rent"], r["name"])))
    gap = now - med
    vs_mid = ("exactly the middle county's" if gap == 0 else
              f"€{abs(gap):,} ({abs(round(gap / med * 100))}%) {'above' if gap > 0 else 'below'} the middle county's")

    title = f"Average Rent in {c} {yr}: €{now:,}/month"  # the layout adds " | Malav Naik"; keep the whole under 60
    glance = county_glance(c, out, summ, areas)
    # Google shows about 155 characters: lead with the answers people search for ("rent in X", "2 bedroom").
    beds_txt = ", ".join(f"{b}-bed €{v[-1]:,}" for b, v in ((b, rent[cid].get(b)) for b in "123") if v and v[-1] is not None)
    desc = (f"Average rent in {c}: €{now:,} a month ({period})"
            + (f", {ch1.split(' (')[0]} on a year" if ch1 else "") + ". "
            + (beds_txt + ". " if beds_txt else "")
            + "Official RTB data.")
    dataset = {"name": f"Average monthly rent of new tenancies in County {c}, 2008–{yr}",
               "description": f"The Residential Tenancies Board's average monthly rent for new tenancies in County {c} and its towns, "
                              f"by bedrooms and property type, every half-year since 2008, published by the CSO in table RIH02.",
               "url": "https://data.cso.ie/table/RIH02", "license": "https://creativecommons.org/licenses/by/4.0/",
               "place": f"County {c}, Ireland", "keywords": ["rent", c, "Ireland", "RTB", "CSO", "housing"],
               "sources": ["https://data.cso.ie/table/RIH02", "https://data.cso.ie/table/DEA05"],
               "creator": "Residential Tenancies Board (RTB), published by the Central Statistics Office (CSO)"}
    fm = lambda v: json.dumps(v, ensure_ascii=False)  # JSON is valid YAML, and safe for any text
    return f"""---
# Written by scripts/rent_build.py from data/rent/rents.json. Don't edit by hand: changes are overwritten on the next refresh.
layout: default
wide: true
body_class: rr-page
title: {fm(title)}
description: {fm(desc)}
rent_county: {fm(c)}
image: {{ path: /images/rent/og.png, width: 1200, height: 630, alt: "Irish Rent Reality Check at malavnaik.com/rent" }}
dataset: {fm(dataset)}
faq: {fm([{"q": q, "a": a} for q, a in faq])}
---
<div class="rr">
{{% include rent-bar.html id="{cid}" %}}
<p class="rr-crumbs"><a href="/ireland-guides/">Ireland Guides</a> / <a href="/rent/">Rent</a> / {e(c)}</p>
<h1>Average rent in {e(c)} ({yr})</h1>
<div class="rr-pair">
<div>
<p class="rr-big">€{now:,}<small> a month</small></p>
<p class="rr-tag">{period}, latest from the CSO</p>
<p class="rr-actions"><a class="btn btn-accent" href="/rent/?area={cid}">Explore {e(c)} in the rent tool</a></p>
</div>
<div>
<p>The average monthly rent for a new tenancy in County {e(c)} was <strong>€{now:,}</strong> in {period}{f", {ch1} on a year earlier" if ch1 else ""}.</p>
<p>{e(c)} is the {'most' if me['rank'] == 1 else ordinal(me['rank']) + ' most'} expensive of Ireland's 26 counties for new rents{f", and rents are {ch10} on ten years earlier" if ch10 else ""}. On typical pay in Co. {e(c)}, the average rent takes about {share}% of take-home pay.</p>
<p class="small">{source}</p>
</div>
</div>

<section class="rr-part" aria-labelledby="glance-title">
  <h2 id="glance-title">Rent in {e(c)} at a glance</h2>
  {glance}
</section>

<div class="rr-pair" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))">
<section class="rr-part" aria-labelledby="beds-title">
  <h2 id="beds-title">By number of bedrooms</h2>
  <p class="small">{when(P[-1])}</p>
  <table class="num"><thead><tr><th scope="col">Bedrooms</th><th scope="col">Average monthly rent</th></tr></thead><tbody>{beds}</tbody></table>
  <p class="small muted">– means the RTB published no average, usually because too few new tenancies were registered.</p>
</section>
{f'''
<section class="rr-part" aria-labelledby="types-title">
  <h2 id="types-title">By property type</h2>
  <p class="small">{when(P[-1])}</p>
  <table class="num"><thead><tr><th scope="col">Property type</th><th scope="col">Average monthly rent</th></tr></thead><tbody>{type_rows}</tbody></table>
  <p class="small muted">All bedroom counts. – means the RTB published no average for that type.</p>
</section>
''' if types else ''}</div>
<section class="rr-part" aria-labelledby="areas-title">
  <h2 id="areas-title">Towns and areas in {e(c)}, all homes</h2>
  <div class="rr-scroll"><table class="num"><thead><tr><th scope="col">Area</th><th scope="col">Average rent a month</th><th scope="col">Half-year</th></tr></thead><tbody>{rows}</tbody></table></div>
  <p class="small muted">Most expensive first. Areas without a published figure since {when(P[-5])} are left out.</p>
</section>

{f"""<section class="rr-part" aria-labelledby="districts-title">
  <h2 id="districts-title">Rent by Dublin postal district</h2>
  <p>{" · ".join(f'<a href="/rent/{d["id"]}/">{e(d["name"])}</a>' for d, _ in district_areas(out, place_pages(out)))}</p>
  <p class="small muted">Each district page lists the official figures for its neighbourhoods.</p>
</section>
""" if c == "Dublin" else ""}
<section class="rr-part" aria-labelledby="pay-title">
  <h2 id="pay-title">Rent vs pay in {e(c)}</h2>
  <table class="num" style="max-width:46rem"><tbody>
    <tr><th scope="row">Median weekly pay, before tax ({out["income"]["year"]})</th><td>€{inc["weekly"]:,.2f}</td></tr>
    <tr><th scope="row">Estimated take-home pay a month</th><td>€{inc["take_home"]:,}</td></tr>
    <tr><th scope="row">Average new rent a month</th><td>€{now:,}</td></tr>
    <tr><th scope="row">Share of take-home pay on rent</th><td>{share}%</td></tr>
    <tr><th scope="row">Pay needed to keep rent to {round(RULE * 100)}% of take-home</th><td>about €{salary:,} a year</td></tr>
  </tbody></table>
  <p class="small muted">One person on the county's median pay, after income tax, USC and PRSI at {out["income"]["tax_year"]} rates (single PAYE employee). An estimate, not tax advice.</p>
</section>

<section class="rr-part" aria-labelledby="compare-title">
  <h2 id="compare-title">How {e(c)} compares</h2>
  <p>At €{now:,} a month, {e(c)}'s average new rent is {vs_mid} (€{med:,}: half of Ireland's 26 counties are dearer, half cheaper). The CSO's average-rent tables don't include a national figure, so this compares with the middle county instead. Neighbouring counties:</p>
  <div class="rr-scroll"><table class="num"><thead><tr><th scope="col">County</th><th scope="col">Average monthly rent</th><th scope="col">Change on a year</th><th scope="col">Share of take-home pay</th></tr></thead><tbody>{cmp_rows}</tbody></table></div>
  <p class="small muted">{when(P[-1])}. <a href="/rent/#counties-title">All 26 counties</a>.</p>
</section>

{embed_block(cid, f"Co. {c}", f"/rent/{cid}/")}

<section class="rr-part" aria-labelledby="faq-title">
  <h2 id="faq-title">Frequently asked questions</h2>
  {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
</section>

{{% include youtube.html key="rent" %}}

<p class="small" style="margin-top:32px">Averages for <strong>new</strong> tenancies registered with the RTB, not what every tenant pays, and not adjusted for inflation.
Take-home pay: median weekly earnings in Co. {e(c)} ({out["income"]["year"]}, €{inc["weekly"]:,.2f} before tax, CSO table DEA05), estimated after tax for one PAYE earner at {out["income"]["tax_year"]} rates.
Sources: <a href="https://data.cso.ie/table/RIH02">CSO table RIH02</a> and <a href="https://data.cso.ie/table/DEA05">DEA05</a>, © CSO and RTB, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
</div>
"""


def embed_block(pid, label, url):
    """'Add this rent box to your website': a live preview and the code to copy. The plain link under the iframe
    is the part search engines count; the box itself (/rent/embed/) refreshes with the data."""
    code = (f'<iframe src="https://malavnaik.com/rent/embed/?area={pid}" title="Average rent in {label}" width="100%" '
            f'height="250" style="border:0;max-width:420px" loading="lazy"></iframe>\n'
            f'<p style="font-size:13px">Rent data: <a href="https://malavnaik.com{url}">average rent in {label}</a> '
            f'(official RTB figures, via malavnaik.com)</p>')
    e = html.escape
    return (f'<details class="rr-part">\n'
            f'  <summary><strong>Add this rent box to your website (free)</strong></summary>\n'
            f'  <p>Paste this code into any web page (it works in WordPress, Wix, Squarespace and most site builders). '
            f'The box updates itself when new official figures come out.</p>\n'
            f'  <iframe src="/rent/embed/?area={pid}" title="Preview: average rent in {e(label)}" width="100%" height="250" '
            f'style="border:0;max-width:420px" loading="lazy"></iframe>\n'
            f'  <label class="small" for="embed-code" style="display:block;margin-top:.8rem">Code to copy (tap the box to select it all)</label>\n'
            f'  <textarea id="embed-code" readonly rows="5" style="width:100%;font:13px/1.4 monospace" '
            f'onfocus="this.select()" onclick="this.select()">{e(code)}</textarea>\n'
            f'  <p class="small muted">Free to use on any site, including commercial ones, as long as the link underneath stays. '
            f'Figures © RTB and CSO, CC BY 4.0.</p>\n'
            f'</details>')


def nth(k, n, most, least):
    """'the biggest', 'the 3rd biggest' ... 'the smallest': rank k of n in words."""
    return f"the {most}" if k == 1 else f"the {least}" if k == n else f"the {ordinal(k)} {most}"


def county_glance(c, out, summ, areas):
    """150+ words that differ on every county page, all worked out from the data: dearest and cheapest areas,
    change since 2020, rent against the local median wage, rank among the 26 counties, nearby counties."""
    P, rent, e = out["periods"], out["rent"], html.escape
    i, period, by = len(P) - 1, when(P[-1]), {r["name"]: r for r in summ["counties"]}
    me, inc = by[c], out["income"]["counties"][c]
    s, now = rent[slug(c)]["all"], by[c]["rent"]
    link = lambda r: f'<a href="/rent/{r["id"]}/">{e(r["name"])}</a> (€{r["rent"]:,})'
    paras = []

    # 1. Dearest and cheapest areas, from areas with a figure for the latest half-year only, so they compare like with like.
    fresh = sorted(((v, p) for v, p, w in areas if w == P[-1]), key=lambda r: (-r[0], r[1]["name"]))
    if len(fresh) >= 2:
        (hv, hp), (lv, lp) = fresh[0], fresh[-1]
        paras.append(f"Of the {len(fresh)} towns and areas in {e(c)} with a published figure for {period}, the dearest is "
                     f"{e(hp['name'])} at €{hv:,} a month and the cheapest is {e(lp['name'])} at €{lv:,}, a gap of €{hv - lv:,} a month. "
                     f"The county-wide average of €{now:,} sits between the two.")
    else:
        paras.append(f"The RTB published a {period} figure for {'only one town or area' if fresh else 'no individual town or area'} in {e(c)}, "
                     f"usually because too few new tenancies were registered, so the county-wide average of €{now:,} a month is the best guide here.")

    # 2. Change since the same half-year of 2020, and how that compares with the other counties.
    years = int(P[-1][:4]) - 2020
    since = change(s, i, years)
    if since:
        j = i - 2 * years
        rises = sorted((rent[slug(k)]["all"][i] / rent[slug(k)]["all"][j] - 1 for k in COUNTIES if rent[slug(k)]["all"][j]), reverse=True)
        mine = s[i] / s[j] - 1
        paras.append(f"Since {when(P[j])}, the average new rent in {e(c)} is {since}. That is {nth(rises.index(mine) + 1, len(rises), 'biggest', 'smallest')} "
                     f"rise of the {len(rises)} counties over the same period, where the middle county's rise was "
                     f"{round(statistics.median(rises) * 100)}%.")

    # 3. Rent against the local median wage (before tax), and against estimated take-home pay.
    gross = inc["weekly"] * 52 / 12
    share_rank = sorted((r["share_pct"] for r in summ["counties"]), reverse=True).index(me["share_pct"]) + 1
    paras.append(f"Median pay in Co. {e(c)} is €{inc['weekly']:,.2f} a week before tax ({out['income']['year']}, CSO), about €{round(gross):,} a month. "
                 f"The average new rent is {round(now / gross * 100)}% of that, or about {me['share_pct']}% of estimated take-home pay, "
                 f"{nth(share_rank, 26, 'highest', 'lowest')} share of take-home pay among the 26 counties.")

    # 4. Rank, nearby counties (the 3 closest in price, linked) and the Rent Tax Credit.
    near = sorted((by[n] for n in NEIGHBOURS[c]), key=lambda r: (abs(r["rent"] - now), r["name"]))[:3]
    dearer = me["rank"] - 1
    paras.append(f"On price, {e(c)} ranks {ordinal(me['rank'])} of Ireland's 26 counties for new rents: {dearer} "
                 f"{'county is' if dearer == 1 else 'counties are'} dearer and {26 - me['rank']} {'is' if 26 - me['rank'] == 1 else 'are'} cheaper. "
                 f"Neighbouring counties closest in price: {', '.join(link(r) for r in near[:-1])}{' and ' if len(near) > 1 else ''}{link(near[-1])}. "
                 f'If you rent your home, you may be able to claim the Rent Tax Credit: see <a href="/rent-tax-credit/">what it is worth against '
                 f"rents in every county</a>.")
    return "\n  ".join(f"<p>{p}</p>" for p in paras)


def hub_front_matter(summ):
    """Keep the /rent/ hub's meta description and dataset name naming the latest period (front matter can't read data)."""
    path = os.path.join(ROOT, "rent", "index.html")
    t = open(path, encoding="utf-8").read()
    desc = (f'description: "Average new-tenancy rents for every Irish county, town and Dublin district, latest figures '
            f'{summ["latest_label"]}, from official RTB data. Free tool by Malav Naik."')
    nat = national()
    if nat:  # Google shows ~60 characters of a title and ~155 of a description: lead with "average rent in Ireland"
        desc = (f'description: "Average rent in Ireland: {nat["rent_eur"]} a month for new tenancies ({nat["label"]}, RTB). '
                f'Official rents for every county, town and Dublin district, free."')
        seo = f'seo_title: "Average Rent in Ireland ({nat["period"][:4]}): {nat["rent_eur"]}/month"'
        t2 = re.sub(r"^seo_title: .*$", lambda m: seo, t, count=1, flags=re.M)
        t = t2 if t2 != t or "\nseo_title: " in t else re.sub(r"^(title: .*)$", lambda m: m.group(1) + "\n" + seo, t, count=1, flags=re.M)
    new = re.sub(r"^description: .*$", lambda m: desc, t, count=1, flags=re.M)
    new = re.sub(r'(name: "Irish rents 2008–)\d{4}', lambda m: m.group(1) + summ["year"], new, count=1)
    assert summ["latest_label"] in new or (nat and nat["rent_eur"] in new), "couldn't update the /rent/ description"
    if new != t:
        with open(path, "w", encoding="utf-8") as f:
            f.write(new)


PLACE_TITLE_MAX = 60 - len(" | Malav Naik")  # the layout adds " | Malav Naik"; Google cuts titles off after about 60


def place_title(n, yr, v):
    """The longest of these that fits: Google shows about 60 characters of a title."""
    tries = [f"Average Rent in {n} ({yr}): €{v:,}/month", f"Rent in {n} ({yr}): €{v:,}/month",
             f"Rent in {n}: €{v:,}/month", f"Rent in {n} ({yr})", f"Rent in {n}"]
    return next((t for t in tries if len(t) <= PLACE_TITLE_MAX), tries[-1])


def place_pages(out):
    """Towns, Dublin districts and smaller areas with a published average in the last two years (the finder's rule):
    [(place, index of its latest half-year)]."""
    P, rent = out["periods"], out["rent"]
    found = []
    for p in out["places"]:
        a = rent[p["id"]].get("all", [])
        k = max((k for k, v in enumerate(a) if v is not None), default=-1)
        if p["level"] != "county" and k >= len(P) - 5 and not DISTRICT.fullmatch(p["name"]):
            found.append((p, k))
    return found


def place_page(p, k, out, meta, summ, pages):
    P, rent, e = out["periods"], out["rent"], html.escape
    n, c, pid = p["name"], p["county"], p["id"]
    dist = re.search(r", (Dublin \d+W?)$", n)
    # A district gets a page only if the RTB publishes its own total (it doesn't for e.g. Dublin 22): link only then.
    dist_page = dist and any(q["name"] == dist.group(1) for q in out["places"])
    s = rent[pid]["all"]
    now, period, yr = s[k], when(P[k]), P[k][:4]
    ch1, ch10 = change(s, k, 1), change(s, k, 10)
    cs = rent[slug(c)]["all"][k]  # the county's average for the same half-year (build() checks counties have the latest)
    inc = out["income"]["counties"][c]
    share = round(now / inc["take_home"] * 100)
    same = sorted(((q, j) for q, j in pages if q["county"] == c), key=lambda r: -rent[r[0]["id"]]["all"][r[1]])
    level = [q for q, j in same if j == k]  # rank only against areas with a figure for the same half-year
    rank = [q["id"] for q in level].index(pid) + 1 if k == len(P) - 1 else None
    latest_note = "" if k == len(P) - 1 else f" This is the latest published figure: the RTB has published none for {n} since then (usually because too few new tenancies were registered)."
    source = (f'Data updated: <time datetime="{summ["data_updated_iso"]}">{summ["data_updated"]}</time> · figures for {period} · '
              f'Source: RTB via CSO (<a href="https://data.cso.ie/table/RIH02">RIH02</a>) · '
              f'Licence <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>')

    bed = lambda b: (rent[pid].get(b) or [None] * len(P))[k]
    gap = None if cs is None else now - cs
    vs_county = ("" if gap is None else f"the same as the Co. {c} average" if gap == 0 else
                 f"€{abs(gap):,} {'above' if gap > 0 else 'below'} the Co. {c} average of €{cs:,}")
    faq = [(f"What is the average rent in {n}?",
            f"€{now:,} a month for a new tenancy in {period}, averaged over all homes (RTB figures published by the CSO).")]
    if ch1:
        faq.append((f"Is rent going up in {n}?",
                    f"{'Yes' if s[k] > s[k - 2] else 'No'}: the average new rent is {ch1} on a year earlier"
                    + (f", and {ch10} on ten years earlier." if ch10 else ".")))
    if bed("2"):
        faq.append((f"How much is a 2-bed to rent in {n}?",
                    f"About €{bed('2'):,} a month on average for a new 2-bedroom tenancy in {period}."))
    if gap is not None:
        faq.append((f"Is {n} cheaper than the rest of Co. {c}?",
                    f"{'Yes' if gap < 0 else 'No'}. At €{now:,} a month, the average new rent in {n} is {vs_county} ({period})."
                    if gap else f"It's the same: €{now:,} a month, like the Co. {c} average ({period})."))

    beds = "".join(f"<tr><td>{label}</td><td>{'€{:,}'.format(bed(b)) if bed(b) else '–'}</td></tr>"
                   for b, label in [("all", "All homes"), ("1", "1 bed"), ("2", "2 beds"), ("3", "3 beds"), ("4", "4+ beds")])
    history = "".join(f"<tr><td>{when(P[k - 2 * y])}</td><td>€{s[k - 2 * y]:,}</td></tr>"
                      for y in range(11) if k - 2 * y >= 0 and s[k - 2 * y] is not None)
    near = sorted(((q, j) for q, j in same if q["id"] != pid),
                  key=lambda r: (abs(rent[r[0]["id"]]["all"][r[1]] - now), r[0]["name"]))[:8]
    near_rows = "".join(f'<tr><td><a href="/rent/{q["id"]}/">{e(q["name"])}</a></td><td>€{rent[q["id"]]["all"][j]:,}</td><td>{when(P[j])}</td></tr>'
                        for q, j in sorted(near, key=lambda r: (-rent[r[0]["id"]]["all"][r[1]], r[0]["name"])))

    title = place_title(n, yr, now)
    beds_txt = ", ".join(f"{b}-bed €{bed(b):,}" for b in "123" if bed(b))
    desc = (f"Average rent in {n}: €{now:,} a month ({period})" + (f", {ch1.split(' (')[0]} on a year" if ch1 else "") + ". "
            + (beds_txt + ". " if beds_txt else "") + "Official RTB data.")
    dataset = {"name": f"Average monthly rent of new tenancies in {n}, 2008–{yr}",
               "description": f"The Residential Tenancies Board's average monthly rent for new tenancies in {n}, by number of "
                              f"bedrooms, every half-year since 2008, published by the CSO in table RIH02.",
               "url": "https://data.cso.ie/table/RIH02", "license": "https://creativecommons.org/licenses/by/4.0/",
               "place": f"{n}, Ireland", "keywords": ["rent", n, c, "Ireland", "RTB", "CSO"],
               "sources": ["https://data.cso.ie/table/RIH02"],
               "creator": "Residential Tenancies Board (RTB), published by the Central Statistics Office (CSO)"}
    fm = lambda v: json.dumps(v, ensure_ascii=False)
    return f"""---
# Written by scripts/rent_build.py from data/rent/rents.json. Don't edit by hand: changes are overwritten on the next refresh,
# and the page is removed by itself if the RTB stops publishing a figure for this place.
layout: default
wide: true
body_class: rr-page
title: {fm(title)}
description: {fm(desc)}
rent_place: {fm(pid)}
image: {{ path: /images/rent/og.png, width: 1200, height: 630, alt: "Irish Rent Reality Check at malavnaik.com/rent" }}
dataset: {fm(dataset)}
faq: {fm([{"q": q, "a": a} for q, a in faq])}
---
<div class="rr">
{{% include rent-bar.html id="{pid}" %}}
<p class="rr-crumbs"><a href="/ireland-guides/">Ireland Guides</a> / <a href="/rent/">Rent</a> / <a href="/rent/{slug(c)}/">{e(c)}</a> / {(f'<a href="/rent/{slug(dist.group(1))}/">{dist.group(1)}</a> / ' if dist_page else f"{dist.group(1)} / ") if dist else ""}{e(n)}</p>
<h1>Average rent in {e(n)} ({yr})</h1>
<div class="rr-pair">
<div>
<p class="rr-big">€{now:,}<small> a month</small></p>
<p class="rr-tag">{period}, {"latest from the CSO" if k == len(P) - 1 else "latest published"}</p>
<p class="rr-actions"><a class="btn btn-accent" href="/rent/?area={pid}">Explore {e(n)} in the rent tool</a> <a class="btn" href="/rent/{slug(c)}/">All of Co. {e(c)}</a></p>
</div>
<div>
<p>The average monthly rent for a new tenancy in {e(n)} was <strong>€{now:,}</strong> in {period}{f", {ch1} on a year earlier" if ch1 else ""}.{e(latest_note)}</p>
<p>{f"That is {e(vs_county)}. " if vs_county else ""}{f'{e(n)} is {nth(rank, len(level), "most expensive", "cheapest")} of {len(level)} towns and areas in Co. {e(c)} with a figure for {period}' if rank else f"Rents in {e(n)} are"}{f"{',' if rank else ''} {'and rents are ' if rank else ''}{ch10} on ten years earlier" if ch10 else ""}. On typical pay in Co. {e(c)}, this rent takes about {share}% of take-home pay.</p>
<p class="small">{source}</p>
</div>
</div>

<div class="rr-pair" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))">
<section class="rr-part" aria-labelledby="beds-title">
  <h2 id="beds-title">By number of bedrooms</h2>
  <p class="small">{period}</p>
  <table class="num"><thead><tr><th scope="col">Bedrooms</th><th scope="col">Average monthly rent</th></tr></thead><tbody>{beds}</tbody></table>
  <p class="small muted">– means the RTB published no average, usually because too few new tenancies were registered.</p>
</section>

<section class="rr-part" aria-labelledby="history-title">
  <h2 id="history-title">Rent in {e(n)} over ten years</h2>
  <p class="small">All homes, the same half-year each year</p>
  <table class="num"><thead><tr><th scope="col">Half-year</th><th scope="col">Average monthly rent</th></tr></thead><tbody>{history}</tbody></table>
  <p class="small muted">Years with no published figure are left out.</p>
</section>
</div>
{f'''
<section class="rr-part" aria-labelledby="near-title">
  <h2 id="near-title">Areas in Co. {e(c)} with similar rents</h2>
  <div class="rr-scroll"><table class="num"><thead><tr><th scope="col">Area</th><th scope="col">Average rent a month</th><th scope="col">Half-year</th></tr></thead><tbody>{near_rows}</tbody></table></div>
  <p class="small muted"><a href="/rent/{slug(c)}/#areas-title">Every town and area in Co. {e(c)}</a>.</p>
</section>
''' if near_rows else ''}
{embed_block(pid, n, f"/rent/{pid}/")}

<section class="rr-part" aria-labelledby="faq-title">
  <h2 id="faq-title">Frequently asked questions</h2>
  {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
</section>

<p class="small" style="margin-top:32px">Averages for <strong>new</strong> tenancies registered with the RTB, not what every tenant pays, and not adjusted for inflation.
Take-home pay: median weekly earnings in Co. {e(c)} ({out["income"]["year"]}, CSO table DEA05), estimated after tax for one PAYE earner at {out["income"]["tax_year"]} rates.
Sources: <a href="https://data.cso.ie/table/RIH02">CSO table RIH02</a> and <a href="https://data.cso.ie/table/DEA05">DEA05</a>, © CSO and RTB, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
</div>
"""


DISTRICT = re.compile(r"Dublin \d+W?")  # "Dublin 8", "Dublin 6W": the RTB stopped publishing these totals after 2021


def district_areas(out, pages):
    """[(district place, [(area, k), ...])] for every Dublin postal district with at least one area page."""
    found = []
    for p in out["places"]:
        if DISTRICT.fullmatch(p["name"]):
            areas = [(q, k) for q, k in pages if q["name"].endswith(", " + p["name"])]
            if areas:
                found.append((p, areas))
    num = lambda p: (int(re.sub(r"\D", "", p["name"])), p["name"])
    return sorted(found, key=lambda r: num(r[0]))


def district_title(n, yr, lo, hi):
    tries = [f"Rent in {n} ({yr}): €{lo:,}–€{hi:,}/month" if lo != hi else f"Rent in {n} ({yr}): €{lo:,}/month", f"Rent in {n} ({yr})"]
    return next((t for t in tries if len(t) <= PLACE_TITLE_MAX), tries[-1])


def district_page(p, areas, out, summ, districts):
    P, rent, e = out["periods"], out["rent"], html.escape
    n, pid, L = p["name"], p["id"], len(P) - 1
    short = lambda q: q["name"].rsplit(",", 1)[0]
    s = rent[pid]["all"]
    ks = max((k for k, v in enumerate(s) if v is not None), default=-1)
    cur = sorted(((q, rent[q["id"]]["all"][L]) for q, k in areas if k == L), key=lambda r: r[1])
    period, yr = when(P[L]), P[L][:4]
    dub = rent["dublin"]["all"][L]
    old = f"€{s[ks]:,} a month for {when(P[ks])}" if ks >= 0 else None
    if cur:
        (cq, lo), (dq, hi) = cur[0], cur[-1]
        lead = (f"In {period}, the average monthly rent for a new tenancy in {n} ranged from <strong>€{lo:,}</strong> in {e(short(cq))} "
                f"to <strong>€{hi:,}</strong> in {e(short(dq))}, across the {len(cur)} neighbourhood{'s' if len(cur) > 1 else ''} "
                f"of {n} with a figure for that half-year." if len(cur) > 1 else
                f"In {period}, the average monthly rent for a new tenancy in {e(short(cq))}, {n} was <strong>€{lo:,}</strong>, "
                f"the only neighbourhood of {n} with a figure for that half-year.")
    else:
        lo = hi = None
        lead = f"The RTB has no figure for any neighbourhood of {n} for {period}; the latest ones are below."
    two = sorted(((q, rent[q["id"]].get("2", [None] * len(P))[L]) for q, _ in cur), key=lambda r: r[1] or 0)
    two = [(q, v) for q, v in two if v]

    faq = [(f"What is the average rent in {n}?",
            (f"There is no single official figure for {n} since {when(P[ks])}. " if ks >= 0 else "")
            + (f"In {period}, the RTB's averages for new tenancies in its neighbourhoods ranged from €{lo:,} ({short(cq)}) to €{hi:,} ({short(dq)})."
               if cur and lo != hi else f"In {period}, the RTB's average for new tenancies in {short(cq)} was €{lo:,} a month." if cur
               else "See the neighbourhood figures on this page."))]
    if len(cur) > 1:
        faq.append((f"Where is the cheapest rent in {n}?",
                    f"{short(cq)}, at €{lo:,} a month on average for a new tenancy in {period}, of the {len(cur)} neighbourhoods with a figure."))
    if two:
        faq.append((f"How much is a 2-bed to rent in {n}?",
                    f"Between €{two[0][1]:,} ({short(two[0][0])}) and €{two[-1][1]:,} ({short(two[-1][0])}) a month on average for a new "
                    f"2-bedroom tenancy in {period}, depending on the neighbourhood." if len(two) > 1 else
                    f"About €{two[0][1]:,} a month on average for a new 2-bedroom tenancy in {short(two[0][0])} in {period}."))
    if old:
        faq.append((f"What was the last official {n} rent figure?",
                    f"{old}. Since then the RTB has published figures for the neighbourhoods within {n} instead."))

    rows = ""
    for q, k in sorted(areas, key=lambda r: (r[1] != L, -rent[r[0]["id"]]["all"][r[1]], r[0]["name"])):
        a, b2 = rent[q["id"]]["all"], (rent[q["id"]].get("2") or [None] * len(P))[k]
        pc = None if k < 2 or a[k - 2] is None else round((a[k] / a[k - 2] - 1) * 100)
        rows += (f'<tr><td><a href="/rent/{q["id"]}/">{e(short(q))}</a></td><td>€{a[k]:,}</td><td>{"€{:,}".format(b2) if b2 else "–"}</td>'
                 f"<td>{pct_text(pc)}</td><td>{when(P[k])}</td></tr>")
    others = " · ".join(f'<a href="/rent/{d["id"]}/">{e(d["name"])}</a>' if d["id"] != pid else f"<strong>{e(d['name'])}</strong>"
                        for d, _ in districts)
    title = district_title(n, yr, lo, hi) if cur else f"Rent in {n}"
    desc = ((f"Rent in {n}: €{lo:,}–€{hi:,} a month across {len(cur)} neighbourhoods ({period}), from {short(cq)} to {short(dq)}. "
             if cur and lo != hi else f"Rent in {n}: €{lo:,} a month in {short(cq)} ({period}). " if cur else f"Rent in {n} by neighbourhood. ")
            + "Official RTB data.")
    fm = lambda v: json.dumps(v, ensure_ascii=False)
    return f"""---
# Written by scripts/rent_build.py from data/rent/rents.json. Don't edit by hand: changes are overwritten on the next refresh.
layout: default
wide: true
body_class: rr-page
title: {fm(title)}
description: {fm(desc)}
rent_district: {fm(pid)}
image: {{ path: /images/rent/og.png, width: 1200, height: 630, alt: "Irish Rent Reality Check at malavnaik.com/rent" }}
faq: {fm([{"q": q, "a": a} for q, a in faq])}
---
<div class="rr">
{{% include rent-bar.html id="{pid}" %}}
<p class="rr-crumbs"><a href="/ireland-guides/">Ireland Guides</a> / <a href="/rent/">Rent</a> / <a href="/rent/dublin/">Dublin</a> / {e(n)}</p>
<h1>Rent in {e(n)} ({yr})</h1>
<div class="rr-pair">
<div>
{f'<p class="rr-big range">€{lo:,}{f" to €{hi:,}" if lo != hi else ""}<small> a month</small></p><p class="rr-tag">Its neighbourhoods, {period}</p>' if cur else ""}
<p class="rr-actions"><a class="btn btn-accent" href="/rent/?area={pid}">See {e(n)} in the rent tool</a> <a class="btn" href="/rent/dublin/">All of Co. Dublin</a></p>
</div>
<div>
<p>{lead}</p>
<p>{f"There is no single official {e(n)} average any more: the RTB's last one was {old}. Since then it publishes the neighbourhoods within the district, listed below. This page doesn't average them into one number, because the RTB doesn't say how many new tenancies each neighbourhood had. " if old else ""}For comparison, the average new rent across Co. Dublin was €{dub:,} in {period}.</p>
<p class="small">Data updated: <time datetime="{summ["data_updated_iso"]}">{summ["data_updated"]}</time> · Source: RTB via CSO (<a href="https://data.cso.ie/table/RIH02">RIH02</a>) · Licence <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>
</div>
</div>

<section class="rr-part" aria-labelledby="areas-title">
  <h2 id="areas-title">Neighbourhoods in {e(n)}</h2>
  <div class="rr-scroll"><table class="num"><thead><tr><th scope="col">Neighbourhood</th><th scope="col">Average monthly rent</th><th scope="col">2 beds</th><th scope="col">Change on a year</th><th scope="col">Half-year</th></tr></thead><tbody>{rows}</tbody></table></div>
  <p class="small muted">All homes unless stated. Neighbourhoods with a figure for {period} come first, most expensive first. – means no published average.</p>
</section>

<section class="rr-part" aria-labelledby="faq-title">
  <h2 id="faq-title">Frequently asked questions</h2>
  {"".join(f"<h3>{e(q)}</h3><p>{e(a)}</p>" for q, a in faq)}
</section>

<p class="rr-part">Other Dublin postal districts: {others}. <a href="/rent/dublin/">All of Co. Dublin</a>.</p>
<p class="small muted">Averages for <strong>new</strong> tenancies registered with the RTB, not what every tenant pays, and not adjusted for inflation.
Source: <a href="https://data.cso.ie/table/RIH02">CSO table RIH02</a>, © CSO and RTB, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
</div>
"""


def write_pages(out, meta):
    """Write rent/<county>/index.html for all 26 counties and _data/rent_summary.json for the hub.
    Same data in, same files out, so git only sees real changes."""
    summ = summary(out, meta)
    for c in COUNTIES:
        page = county_page(c, out, meta, summ)
        assert f"€{out['rent'][slug(c)]['all'][-1]:,}" in page and page.count("<h3>") >= 4 and "Data updated" in page, c
        glance = page.split('id="glance-title"')[1].split("</section>")[0]
        assert len(re.sub(r"<[^>]+>", " ", glance).split()) >= 150, f"{c}: the at-a-glance text is under 150 words"
        os.makedirs(os.path.join(ROOT, "rent", slug(c)), exist_ok=True)
        with open(os.path.join(ROOT, "rent", slug(c), "index.html"), "w", encoding="utf-8") as f:
            f.write(page)
    pages = place_pages(out)
    ids = {p["id"] for p, _ in pages}
    taken = {slug(c) for c in COUNTIES} | {"embed"}  # county pages and /rent/embed/
    check(not ids & taken, f"A town shares a web address with a county or /rent/embed/: {ids & taken}")
    for p, k in pages:
        page = place_page(p, k, out, meta, summ, pages)
        assert f"€{out['rent'][p['id']]['all'][k]:,}" in page and page.count("<h3>") >= 2, p["id"]
        os.makedirs(os.path.join(ROOT, "rent", p["id"]), exist_ok=True)
        with open(os.path.join(ROOT, "rent", p["id"], "index.html"), "w", encoding="utf-8") as f:
            f.write(page)
    districts = district_areas(out, pages)
    for d, areas in districts:
        page = district_page(d, areas, out, summ, districts)
        assert page.count("<h3>") >= 2 and "/rent/" + areas[0][0]["id"] + "/" in page, d["id"]
        os.makedirs(os.path.join(ROOT, "rent", d["id"]), exist_ok=True)
        with open(os.path.join(ROOT, "rent", d["id"], "index.html"), "w", encoding="utf-8") as f:
            f.write(page)
    made = {d["id"] for d, _ in districts}
    for p, _ in pages:  # every district a town page links to must have a page
        linked = set(re.findall(r'href="/rent/(dublin-\d+w?)/"', open(os.path.join(ROOT, "rent", p["id"], "index.html"), encoding="utf-8").read()))
        check(linked <= made, f"{p['id']} links to district pages that aren't built: {linked - made}")
    # A place the RTB stopped publishing loses its page (only pages this script wrote: they carry rent_place).
    for d in os.listdir(os.path.join(ROOT, "rent")):
        path = os.path.join(ROOT, "rent", d, "index.html")
        if d not in ids and os.path.isfile(path) and "\nrent_place: " in open(path, encoding="utf-8").read():
            os.remove(path)
            os.rmdir(os.path.dirname(path))
            print(f"Removed rent/{d}/: no published figure since {when(out['periods'][-5])}.")
    with open(os.path.join(ROOT, "_data", "rent_summary.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(summ, indent=1, ensure_ascii=False) + "\n")
    hub_front_matter(summ)
    print(f"Wrote {len(COUNTIES)} county pages, {len(pages)} town and area pages, {len(districts)} Dublin district pages in rent/ and _data/rent_summary.json (latest {out['periods'][-1]}).")


def self_test():
    assert district_title("Dublin 8", "2025", 1758, 2099) == "Rent in Dublin 8 (2025): €1,758–€2,099/month"
    assert DISTRICT.fullmatch("Dublin 6W") and not DISTRICT.fullmatch("Rathmines, Dublin 6") and not DISTRICT.fullmatch("Dublin")
    assert "Ranelagh, Dublin 6".endswith(", Dublin 6") and not "Terenure, Dublin 6W".endswith(", Dublin 6")
    assert place_title("Tullow, Carlow", "2025", 950) == "Rent in Tullow, Carlow (2025): €950/month"  # "Average ..." is 49
    assert place_title("Naas", "2025", 1650) == "Average Rent in Naas (2025): €1,650/month"
    assert all(len(place_title(n, "2025", 12345)) <= PLACE_TITLE_MAX for n in ("Dublin 8", "South Circular Road, Dublin 8", "Newtownmountkennedy, Wicklow"))
    assert county_of("Tullow, Carlow") == "Carlow" and county_of("Artane, Dublin 5") == "Dublin"
    assert county_of("Galway City") == "Galway" and county_of("Dublin 6W") == "Dublin"
    assert level("Cork") == "county" and level("Cork City") == "town" and level("Tullow, Carlow") == "area"
    assert slug("Artane, Dublin 5") == "artane-dublin-5" and slug("Dublin 6W") == "dublin-6w"
    try:
        county_of("Atlantis")
        raise AssertionError("county_of should reject unknown places")
    except CheckFailed:
        pass
    # A tiny JSON-stat table, read back cell by cell (sparse "value" form included).
    t = {"id": ["A", "B"], "dimension": {"A": {"label": "A", "category": {"index": ["x", "y"], "label": {"x": "X", "y": "Y"}}},
                                         "B": {"label": "B", "category": {"index": {"p": 0, "q": 1}, "label": {"p": "P", "q": "Q"}}}},
         "value": {"1": 5, "2": 7}}
    _, rows = read_jsonstat(t)
    assert [(r["A"], r["B"], r["value"]) for r in rows] == [("X", "P", None), ("X", "Q", 5), ("Y", "P", 7), ("Y", "Q", None)]
    # Hand-worked: €848.06 a week = €44,099.12 a year. Tax 8,800 + 99.12×40% − 4,000 = 4,839.65.
    # USC 60.06 + 333.76 + 15,399.12×3% = 855.79. PRSI 1,918.31. Take-home 36,485.37 / 12 = 3,040.45.
    assert round(take_home_monthly(848.06, TAX_2026), 2) == 3040.45, take_home_monthly(848.06, TAX_2026)
    # €500 a week = €26,000: tax 5,200 − 4,000 = 1,200; USC 60.06 + 13,988×2% = 339.82; PRSI 1,131.
    assert round(take_home_monthly(500, TAX_2026), 2) == round((26000 - 1200 - 339.82 - 1131) / 12, 2)
    # 2027, €35,000 a year: the Department of Finance's own Table 2 gives income tax €2,750 and USC €567. PRSI 1,522.50 at 4.35%.
    assert round(take_home_monthly(35000 / 52, TAX_2027), 2) == round((35000 - 2750 - 566.82 - 1522.5) / 12, 2)
    # 2027, the Dublin median again, now all under the band: tax 8,819.82 − 4,250; USC 60.06 + 365.76 + 413.97; PRSI 1,918.31.
    assert abs(take_home_monthly(848.06, TAX_2027) - (44099.12 - 4569.82 - 839.79 - 1918.31) / 12) < 0.01
    assert [tax_on(d)["year"] for d in ("2026-12-31", "2027-01-01", "2028-05-01")] == [2026, 2027, 2027]
    assert (tax_on("2027-09-30")["prsi"], tax_on("2027-10-01")["prsi"]) == (0.0435, 0.045)
    assert tax_text(TAX_2027) == ("at 2027 rates: income tax 20% up to €46,500 and 40% above, minus €4,250 of tax credits; "
                                  "USC 0.5%, 2%, 3% and 8% bands; PRSI 4.35%.")
    assert [ordinal(n) for n in (1, 2, 3, 4, 11, 12, 13, 21, 22)] == ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]
    assert change([100, None, 150], 2, 1) == "up €50 (50%)" and change([100, None, None, 150], 3, 1) is None
    assert set(NEIGHBOURS) == COUNTIES and all(c in NEIGHBOURS[n] for c in COUNTIES for n in NEIGHBOURS[c]), "NEIGHBOURS isn't two-way"
    for r in (900, 1500, 2600):  # the pay found really does keep rent at about 30% of take-home (within the €500 rounding)
        assert abs(take_home_monthly(salary_needed(r) / 52) * RULE - r) < 15, r
    assert nice_date("2026-05-14T11:00:00Z") == "14 May 2026" and pct_text(-3) == "−3%" and pct_text(None) == "–"
    rows = [{"name": "Dublin", "rent": 2000, "rent_eur": "€2,000"}, {"name": "Leitrim", "rent": 900, "rent_eur": "€900"}]
    nat = {"rent_eur": "€1,953", "label": "April–June 2026", "yoy_pct": 12.8, "report_url": "https://rtb.ie/x.pdf", "period": "2026 Q2"}
    assert hub_faq(rows, "July–December 2025", "14 May 2026", nat)[0]["a"].startswith("€1,953 a month for a new tenancy in April–June 2026, up 12.8%")
    assert len(f'Average Rent in Ireland ({nat["period"][:4]}): {nat["rent_eur"]}/month | Malav Naik') <= 60
    f = hub_faq(rows, "July–December 2025", "14 May 2026")
    assert "€2,000" in f[0]["a"] and f[1]["a"].startswith("Leitrim") and "14 May 2026" in f[3]["a"], f
    assert nth(1, 26, "biggest", "smallest") == "the biggest" and nth(26, 26, "a", "the lowest").endswith("lowest")
    assert nth(3, 26, "highest", "lowest") == "the 3rd highest"
    assert coverage(["2008H1", "2025H2"]) == "2008-01/2025-12" and coverage(["2008H2", "2026H1"]) == "2008-07/2026-06"
    assert ", ".join(f"{b}-bed €{v[-1]:,}" for b, v in (("1", [None]), ("2", [938])) if v and v[-1] is not None) == "2-bed €938"
    print("Self-test passed.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", help="saved JSON-stat copy of RIH02 instead of downloading")
    ap.add_argument("--earnings", help="saved JSON-stat copy of DEA05 instead of downloading")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--pages-only", action="store_true", help="rewrite the pages from the saved data, no download")
    a = ap.parse_args()
    if a.self_test:
        return self_test()
    meta_path = os.path.join(OUT, "meta.json")
    if a.pages_only:
        return write_pages(json.load(open(os.path.join(OUT, "rents.json"), encoding="utf-8")), json.load(open(meta_path)))
    def load(path, code):
        if path:
            return json.load(open(path, encoding="utf-8"))
        with urllib.request.urlopen(API.format(code), timeout=300) as r:
            return json.load(r)
    table, earnings = load(a.source, "RIH02"), load(a.earnings, "DEA05")
    previous = json.load(open(meta_path)) if os.path.exists(meta_path) else None
    try:
        out, meta = build(table, earnings, previous)
    except CheckFailed as e:
        sys.exit(f"CHECK FAILED, nothing was published: {e}")
    write(out, meta)
    write_pages(out, json.load(open(meta_path)))


if __name__ == "__main__":
    main()
