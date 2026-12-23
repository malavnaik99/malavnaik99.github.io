"""Turn the saved employment permit workbooks (scripts/permits_build.py) into one tidy set of figures.

  python3 scripts/permits_data.py              rebuild the figures from the saved editions (monthly job)
  python3 scripts/permits_data.py --employers  build the employer search's file for the same editions (every deploy)
  python3 scripts/permits_data.py --self-test  offline tests

Writes:
  _data/permits.json   everything /employment-permits/ shows: yearly and monthly totals, sectors, counties, nationalities, the fair
                       same-months comparison, and what changed in months already published
  data/permits/totals.csv, sectors.csv, counties.csv, nationalities.csv   the same figures as plain tables, with the official labels
  data/permits/employers.json   every organisation issued a permit since 2020. Names that may be a private person's are left
                                out (is_organisation()). Not kept in git (.gitignore)

Rules: only editions that passed their checks are used (2020 has a known fault, see labels.json). To take an edition back, set its
"status" to "held" in editions.json and run this again: the page returns to the edition before it, and the monthly job leaves it alone. Totals start in 2011, because the
2009 and 2010 workbooks disagree with each other. Sectors and employers start in 2020 and are never joined to older ones. Nothing is
estimated: a figure the Department doesn't publish is empty. Every label that is changed is listed in data/permits/labels.json.
If anything doesn't add up, it stops and leaves the last good files as they were.
"""
import collections
import csv
import hashlib
import io
import json
import re
import sys

import permits_build as pb
from rent_national import sheet_rows

FIRST = 2011
KNOWN_FAULTS = {"2020-12"}  # failed for a reason explained in labels.json, and usable with care
MEASURES = ("issued", "refused", "withdrawn", "new", "renewal")
PAGE = "_data/permits.json"
clean = lambda v: re.sub(r"\s+", " ", str(v or "")).strip()  # noqa: E731
suffix = re.compile(r"\b(limited|ltd|unlimited|uc|ulc|dac|designated activity company|plc|llp|teoranta|teo|company|co|clg)\b\.?")


# ---- The older layouts, 2011 to 2019 ----
def old_table(grid, year):
    """A nationality or county workbook: ({official label: {measure: n}}, {measure: total})."""
    head = next(i for i, r in enumerate(grid) if "New" in [clean(c) for c in r])
    names = [clean(c).lower() for c in grid[head]]
    cols = {m: next(i for i, n in enumerate(names) if n in alt) for m, alt in
            {"new": ("new",), "renewal": ("renewal", "renewals"), "issued": ("total", "issued"), "refused": ("refused",), "withdrawn": ("withdrawn",)}.items()}
    label = next(i for i, n in enumerate(names) if n.startswith(("nationality", "county")))
    rows, total = {}, None
    for r in grid[head + 1:]:
        if not isinstance(r[cols["issued"]], float):
            continue
        figures = {m: pb.whole(r[c], f"a {year} figure") for m, c in cols.items()}
        if year in r[:label]:
            total = figures
        elif clean(r[label]):  # 2017 also has a row for December alone, with no label: left out
            rows[clean(r[label])] = figures
    return rows, total


def old_months(grid):
    """Issued each month from an older sector workbook, by adding up its rows (its printed month totals have typing errors)."""
    head = next(i for i, r in enumerate(grid) if "New" in [clean(c) for c in r])
    names = [clean(c).lower() for c in grid[head]]
    at, issued, out, now = names.index("month"), names.index("total"), {}, None
    for r in grid[head + 1:]:
        if pb.month(r[at]):
            now = pb.month(r[at])
            out[now] = 0
        elif now and isinstance(r[issued], float):
            out[now] += pb.whole(r[issued], "a monthly figure")
    if sorted(out) != list(range(1, 13)):
        raise ValueError(f"an older sector workbook has months {sorted(out)}")
    return [out[m] for m in range(1, 13)]


def old_year(entry):
    """2011 to 2019, in the same shape as new_year(), without sectors or employers."""
    year = int(entry["period"][:4])
    grid = {k: sheet_rows((pb.OUT / "raw" / entry["folder"] / f["file"]).read_bytes(), cols="ABCDEFGHI")
            for f in entry["files"] for k in ("national", "county", "sector") if k in f["file"]}
    out = {"year": year, "entry": entry, "months": old_months(grid["sector"])}
    for kind, key in (("nationality", "national"), ("county", "county")):
        out[kind], total = old_table(grid[key], year)
        if out.setdefault("total", total) != total:
            raise ValueError(f"{year}: nationality and county disagree")
        check_sums(out[kind], total, f"{year} {kind}")
    if total["new"] + total["renewal"] != total["issued"]:
        raise ValueError(f"{year}: new and renewal don't add up to issued")
    return out


# ---- The layout since 2020 ----
def new_year(entry, books):
    months = books["sector"]["months"]
    two = lambda k: {n: {"issued": f[0], "refused": f[1]} for n, f in books[k]["rows"].items()}  # noqa: E731
    return {"year": int(entry["period"][:4]), "entry": entry, "months": books["sector"]["total"][:months], "nationality": two("nationality"), "county": two("county"),
            "total": dict(zip(("issued", "refused"), books["nationality"]["total"])),
            "sector": {n: f[:months] for n, f in books["sector"]["rows"].items()}, "employers": {n: f[:months] for n, f in books["employers"]["rows"].items()}}


def withdrawn(entry):
    """The withdrawn total, which pb.read() skips because the Department stopped publishing it after 2024; or None."""
    f = next(f for f in entry["files"] if f["kind"] == "nationality")
    grid = sheet_rows((pb.OUT / "raw" / entry["folder"] / f["file"]).read_bytes())
    col = next((i for r in grid[:3] for i, c in enumerate(r) if clean(c) == "Withdrawn"), None)
    if col is None:
        return None
    figures = [(clean(r[0]).lower() == "grand total", pb.whole(r[col], "withdrawn")) for r in grid if isinstance(r[col], float)]
    total = sum(v for is_total, v in figures if is_total)
    if total != sum(v for is_total, v in figures if not is_total):
        raise ValueError(f"{entry['period']}: withdrawn doesn't add up")
    return total


def check_sums(rows, total, what):
    for m, t in total.items():
        got = sum(r.get(m, 0) for r in rows.values())
        if got != t:
            raise ValueError(f"{what}: {m} adds up to {got:,}, but the workbook says {t:,}")


# ---- Putting it together ----
def add(rows):
    """Add up several {measure: n}."""
    out = collections.Counter()
    for r in rows:
        out.update(r)
    return dict(out)


def tidy(rows, name):
    groups = collections.defaultdict(list)
    for official, figures in rows.items():
        groups[name(official)].append(figures)
    return {n: add(v) for n, v in groups.items()}


def fair(years):
    """The newest year against every earlier one, over the same months only."""
    new = years[-1]
    n, now = len(new["months"]), sum(new["months"])
    return [{"year": y["year"], "issued": sum(y["months"][:n]), "change_pct": round((now / sum(y["months"][:n]) - 1) * 100, 1)} for y in reversed(years[:-1])]


# ---- Private people ----
# Families and sole traders are in the official employer files under their own names, so the search lists a name only when something in it
# shows an organisation: a legal form, a business word, or a single word. Anything else is left out and only counted. An organisation left
# out by this rule can be added, after a person has looked at it, to "organisations" in data/permits/labels.json.
LEGAL_FORM = re.compile(
    r"(?<!\w)(?:limited|ltd|limted|limitied|limtied|limitd|unlimited|dac|d\.a\.c\.|designated activity|plc|p\.l\.c|llp|teoranta|company|clg|incorporated|"
    r"inc|gmbh|llc|pllc|corp|corporation|sarl|uab|s\.a\.|b\.v\.?|n\.v\.?|s\.r\.l\.?|s\.r\.o\.?|n\.a\.|a\.g\.)(?![a-z])"
    r"|(?<!\w)(?:ulc|u\.?c\.?|(?:&|and) co\.?)$", re.I)
BUSINESS_WORD = re.compile(
    r"(?<!\w)(?:"
    r"academ(?:y|ies)|accountancy|accountants?|acquisitions?|advis(?:ers|ors|ory)|agenc(?:y|ies)|airlines?|airport|airways|allianc?e|"
    r"ambulance|anonim|antiques|apartments|architects?|architecture|archives?|associates|associations?|athletics?|"
    r"aut(?:o|os|omotive|ism)|authority|aviation|bakeries|bakers|bakery|bank|bar|basketball|beauty|bistro|bloodstock|board|bookmakers|"
    r"boutique|brewery|brewing|brokerage|bros|brothers|builders|building|bus|business|butchers|cafe|café|capital|care|carpentry|cars?|"
    r"caterers|catering|center|centres?|chamber|charity|chartered|chemists?|childcare|children'?s?|chinese|chocolates|"
    r"cinema|civil|cleaning|clinics?|clubs?|co-?op|co-?operative|colleges?|coláiste|commercial|commission|commissioners|communications|"
    r"community|computers?|computing|conference|congregation|constructions?|consultanc(?:y|ies)|consultants?|consulting|contracting|"
    r"contractors?|controls|convent|corporate|council|couriers|couture|creative|creche|cricket|crèche|cuideachta|cuisine|cumann|cyber|"
    r"dair(?:y|ies)|data|delivery|dental|dentists?|department|designs?|developments?|diagnostics?|digital|dining|diocese|disability|"
    r"distillery|distribution|distributors|dublin|earthmoving|education(?:al)?|ehealth|eireann|electric(?:al)?|electronics?|embassy|"
    r"energy|engineering|engineers|enterprises?|entertainments?|environmental|equestrian|equine|estates?|europe(?:an)?|events|"
    r"executive|exports?|fabrication|facilities|family practice|farming|farms?|fashions?|federation|festival|films?|finance|financial|"
    r"fisheries|fitness|flooring|florists?|foods?|football|foundation|fruit|fund|funds|furniture|gaa|gaelic|galler(?:y|ies)|garage|"
    r"garages|gardens|gas|global|golf|government|group|gym|gymnastics?|hair|hairdress(?:ing|ers)|haulage|health|healthcare|herbs|hire|"
    r"hockey|holdings?|holidays|home(?:care|s)?|horticulture|hospice|hospitality|hospitals?|hostel|hotels?|house|housing|hse|hub|"
    r"iarnród|industr(?:y|ies|ial)|information|inn|innovations?|installations?|institiúid|institutes?|institution|insulations?|"
    r"insurance|integrated|interiors|international|investments?|ireland|irish|jewellers|jockey|joinery|kitchens?|laborator(?:y|ies)|"
    r"labs?|landscaping|laundry|law society|lawyers|league|leasing|leisure|library|lodge|logistics|machinery|maintenance|management|"
    r"manufacturers|manufacturing|marketing|meats?|mechanical|media|medical|medicine|mental|mines|ministr(?:y|ies)|"
    r"mission(?:ary|aries)?|mobility|montessori|motors?|museum|mushrooms?|music|national|network(?:s|ing)?|nurser(?:y|ies)|nursing|"
    r"office|operations|optical|opticians|optometrists?|orchestra|order|organi[sz]ation|orthodontics?|osteopath(?:s|ic|y)?|packaging|"
    r"parish|partners?(?:hip)?|pharma|pharmac(?:y|ies|eutical|euticals|ists)|photography|physio(?:therapy)?|pizza(?:s)?|pizzeria|"
    r"plastering|plastics|plumbing|poultry|practice|precision|presbyterian|press|print(?:ing|ers)|production(?:s)?|products|"
    r"project|projects|properties|property|provincial|psychology|pub|publishing|quarries|racing|radio|radiology|raidió|railway|"
    r"recruitment|recycling|refrigeration|refugee|regional|regulation|regulator|relief|renewables?|renovations|rentals?|repairs?|"
    r"research|residential|resources?|restaurants?|retail|retirement|roofing|rugby|safety|salons?|sawmills|schools?|science|sciences|"
    r"seafoods?|security|services?|shipping|shop|sisters of|soccer|social|sociedad|societ(?:y|ies)|societe|software|solicitors?|"
    r"solutions|spa|specsavers|sports?|stables|stationery|stockbrockers|stockbrokers|stores?|stud|studios?|supermarkets?|suppliers|"
    r"supplies|support|surger(?:y|ies)|surveyors|swimming|systems?|tailoring|takeaway|tandoori|tavern|taverns|team|tech|technical|"
    r"technolog(?:y|ies|ical)|telecom(?:s|munications)?|tennis|textiles?|theatre|therap(?:y|ies|eutics)|tourism|tours|toys|trading|"
    r"training|transport|travel|treatments?|trust|tyres?|undertaking|union|universal|university|utilities|ventilation|veterinary|vets|"
    r"village|voluntary|welding|wholesale|windows|wines?|woollen|workshops?|worldwide|yoga|youth|éireann"
    r")(?!\w)", re.I)


def is_organisation(name, reviewed=()):
    """Does the name itself show an organisation? "Mary Example t/a Example Travel" doesn't: the part before "t/a" is a person."""
    owner = re.split(r"\bt/a\b", clean(name), flags=re.I)[0]
    return bool(LEGAL_FORM.search(owner.strip()) or BUSINESS_WORD.search(owner) or re.fullmatch(r"[^\s()]+", owner.strip())) or clean(name).casefold() in reviewed


def employers(years, removed=(), organisations=()):
    """Every name since 2020. Only names that differ in spaces or capitals are one employer; the rest is offered as "similar".
    removed: fingerprints (see fingerprint()) of names taken out because someone asked. organisations: see is_organisation().
    left_out: how many names, and how many permits each year, are in the official files but not listed here."""
    span, new = [y["year"] for y in years], years[-1]
    rows, last = {}, {}
    for i, y in enumerate(years):
        for name, months in y["employers"].items():
            r = rows.setdefault(name.casefold(), {"name": name, "years": [0] * len(span), "before": 0})
            r["name"] = name  # the newest spelling
            r["years"][i] += sum(months)
            if y["year"] == new["year"] - 1:
                r["before"] += sum(months[:len(new["months"])])
            last[name.casefold()] = max(last.get(name.casefold(), ""), f"{y['year']}-{max((m for m, v in enumerate(months, 1) if v), default=0):02d}")
    reviewed = {clean(n).casefold() for n in organisations}
    order = sorted(k for k in rows if fingerprint(k) not in removed and is_organisation(rows[k]["name"], reviewed))
    hidden = [rows[k]["years"] for k in rows.keys() - set(order)]
    alike = collections.defaultdict(list)
    for i, k in enumerate(order):
        alike[re.sub(r"[^\w]+", " ", suffix.sub(" ", k.replace("&", " and "))).strip()].append(i)
    return {"to": new["entry"]["period"], "years": span, "columns": ["name", "issued each year", "last month issued", f"issued January to {pb.calendar.month_name[len(new['months'])]} {new['year'] - 1}"],
            "rows": [[rows[k]["name"], rows[k]["years"], last[k], rows[k]["before"]] for k in order], "left_out": {"names": len(hidden), "issued": [sum(c) for c in zip(*hidden)] or [0] * len(span)}, "similar": [v for k, v in alike.items() if k and len(v) > 1]}


def fingerprint(name):
    """How a removed name is written in labels.json, so that the list doesn't name the person: SHA-256 of the tidy lower-case name."""
    return hashlib.sha256(clean(name).casefold().encode()).hexdigest()


def versus(now, before):
    """'+2,499 (+34.4%)'. No percentage on a base under 100, where a few permits look like a boom."""
    d = now - before
    return ("no change" if not d else f"{d:+,}".replace("-", "−")) + (f" ({d / before * 100:+.1f}%)".replace("-", "−") if d and before >= 100 else "")


def revisions(editions):
    """What changed in months that were already published, between two editions of the same year."""
    out = []
    usable = [e for e in editions if e["status"] == "checked"]
    for a, b in zip(usable, usable[1:]):
        if a["period"][:4] != b["period"][:4]:
            continue
        old, new = pb.load(a), pb.load(b)
        n = min(old["sector"]["months"], new["sector"]["months"])
        moved = lambda x, y: [[m + 1, x[m], y[m]] for m in range(n) if x[m] != y[m]]  # noqa: E731
        o, w = old["sector"]["rows"], new["sector"]["rows"]
        eo, ew = old["employers"]["rows"], new["employers"]["rows"]
        out.append({"from": a["folder"], "to": b["folder"], "published": b["published"], "months_compared": n, "total": moved(old["sector"]["total"], new["sector"]["total"]),
                    "sectors": {k: moved(o.get(k, [0] * n), w.get(k, [0] * n)) for k in sorted(set(o) | set(w)) if moved(o.get(k, [0] * n), w.get(k, [0] * n))},
                    "employers_changed": sum(1 for k in set(eo) | set(ew) if eo.get(k, [0] * n)[:n] != ew.get(k, [0] * n)[:n])})
    return out


def build(editions, labels):
    """{file name: text} for every output. Raises ValueError if anything doesn't add up."""
    newest = {}
    for e in editions:
        if int(e["period"][:4]) >= FIRST and (e["status"] in ("checked", "saved") or e["period"] in KNOWN_FAULTS):
            newest[e["period"][:4]] = e
    years = []
    for y in sorted(newest):
        e = newest[y]
        if int(y) < pb.FIRST_READ:
            years.append(old_year(e))
        else:
            years.append(new_year(e, pb.load(e)))
            gone = withdrawn(e)
            if gone is not None:
                years[-1]["total"]["withdrawn"] = gone
    if [y["year"] for y in years] != list(range(FIRST, FIRST + len(years))):
        raise ValueError(f"a year is missing between {FIRST} and now: {sorted(newest)}")
    sector = {o: s["key"] for s in labels["sectors"] for o in s["official"]}
    country = {o: n for n, v in labels["nationalities"].items() for o in v}
    place = lambda n: n if n in pb.COUNTIES else "Not one of the 26 counties, or not stated"  # noqa: E731
    modern = [y for y in years if "sector" in y]
    unknown = {n for y in modern for n in y["sector"]} - set(sector)
    if unknown:
        raise ValueError(f"new sector wording, add it to data/permits/labels.json: {', '.join(sorted(unknown))}")

    S = {"to": years[-1]["entry"]["period"], "published": years[-1]["entry"]["published"], "saved": years[-1]["entry"]["saved"],
         "source": pb.INDEX, "years": [], "same_months": {"months": len(years[-1]["months"]), "issued": sum(years[-1]["months"]), "against": fair(years)}}
    for y in years:
        notes = labels["notes"].get(str(y["year"]), [])
        S["years"].append({"year": y["year"], "to_month": len(y["months"]), **{m: y["total"].get(m) for m in MEASURES}, "months": y["months"],
                           "employers": len(y["employers"]) if "employers" in y else None, "edition": y["entry"]["folder"], "status": "checked with a note" if notes else "checked", "notes": notes})
        gap = sum(y["months"]) - y["total"]["issued"]
        if gap and not (abs(gap) <= 13 and notes):
            raise ValueError(f"{y['year']}: the months add up to {gap:+} against the yearly total, and labels.json has no note about it")
    n = len(years[-1]["months"])
    S["sectors"] = [{"key": s["key"], "name": s["name"], "months": {str(y["year"]): [sum(c) for c in zip(*(f for n, f in y["sector"].items() if sector[n] == s["key"]))] or [0] * len(y["months"])
                                                                    for y in modern}} for s in labels["sectors"]]
    for s in S["sectors"]:  # the newest year against the same months of the year before
        this, last = (sum(s["months"].get(str(years[-1]["year"] - i), [0] * 12)[:n]) for i in (0, 1))
        s.update(now=this, before=last, change=versus(this, last))
    S["sectors"].sort(key=lambda s: (s["key"] == "none", -s["now"]))
    for key, kind, name in (("counties", "county", place), ("nationalities", "nationality", lambda n: country.get(n, n))):
        by = {y["year"]: tidy(y[kind], name) for y in years}
        S[key] = [{"name": n, **{m: [by[y].get(n, {}).get(m, 0) for y in by] for m in ("issued", "refused")}} for n in sorted(set().union(*by.values()))]
        for i, y in enumerate(years):  # joining labels must never lose a permit
            if any(sum(r[m][i] for r in S[key]) != y["total"][m] for m in ("issued", "refused")):
                raise ValueError(f"{y['year']}: {key} no longer add up after joining labels")
        for r in S[key]:  # no months here, so the fair comparison is each one's share of its year
            r["share"], r["share_before"] = (round(r["issued"][i] / years[i]["total"]["issued"] * 100, 1) for i in (-1, -2))
        S[key].sort(key=lambda r: ("not stated" in r["name"].lower(), -r["issued"][-1], -r["issued"][-2], r["name"]))
    for i, y in enumerate(modern):
        if [sum(c) for c in zip(*(s["months"][str(y["year"])] for s in S["sectors"]))] != y["months"]:
            raise ValueError(f"{y['year']}: sectors no longer add up after joining labels")

    head = ["year", "months_covered", "measure", "name", "official_label", "value", "edition", "published"]
    base = lambda y: (y["year"], f"1-{len(y['months'])}")  # noqa: E731
    end = lambda y: (y["entry"]["folder"], y["entry"]["published"])  # noqa: E731
    tables = {
        "totals": [(*base(y), m, "All permits", "", v, *end(y)) for y in years for m, v in y["total"].items()] + [(y["year"], m, "issued", "All permits", "", v, *end(y)) for y in years for m, v in enumerate(y["months"], 1)],
        "sectors": [(y["year"], m, "issued", next(s["name"] for s in labels["sectors"] if s["key"] == sector[n]), n, v, *end(y)) for y in modern for n, f in y["sector"].items() for m, v in enumerate(f, 1)],
        "counties": [(*base(y), m, place(n), n, v, *end(y)) for y in years for n, f in y["county"].items() for m, v in f.items()],
        "nationalities": [(*base(y), m, country.get(n, n), n, v, *end(y)) for y in years for n, f in y["nationality"].items() for m, v in f.items()]}
    S["revisions"] = revisions(editions)
    employers(modern)  # built here only to be sure that a deploy can build it
    out = {f"data/permits/{k}.csv": table(head, sorted(v, key=lambda r: (r[0], str(r[1]).zfill(5), r[3], r[4], r[2]))) for k, v in tables.items()}
    out[PAGE] = lines(S)
    return out


def employer_file():
    """The employer search's file, from exactly the editions the page shows. So a newer edition that is still waiting for a fix
    (a new sector name, say) can never stop a deploy, and the search always matches the page."""
    page = json.loads((pb.ROOT / PAGE).read_text(encoding="utf-8"))
    editions = {e["folder"]: e for e in json.loads((pb.OUT / "editions.json").read_text(encoding="utf-8"))}
    years = [new_year(e, pb.load(e)) for y in page["years"] if y["year"] >= pb.FIRST_READ for e in [editions[y["edition"]]]]
    labels = json.loads((pb.OUT / "labels.json").read_text(encoding="utf-8"))
    data = employers(years, set(labels.get("removed", [])), labels.get("organisations", []))
    (pb.OUT / "employers.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Employer search: {len(data['rows']):,} names, {years[0]['year']} to {data['to']}. Left out as possible private people: {data['left_out']['names']:,}.")


def table(head, rows):
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(head)
    for r in rows:
        if any(str(c)[:1] in ("=", "+", "-", "@") for c in r):  # a spreadsheet program would run it as a formula
            raise ValueError("a label starts with = + - or @")
        w.writerow(r)
    return buf.getvalue()


def lines(d):
    """JSON with one line per list item, so a change is easy to see in GitHub."""
    parts = []
    for k, v in d.items():
        body = "[\n  " + ",\n  ".join(json.dumps(x, ensure_ascii=False) for x in v) + "\n ]" if isinstance(v, list) and v else json.dumps(v, ensure_ascii=False)
        parts.append(f" {json.dumps(k)}: {body}")
    return "{\n" + ",\n".join(parts) + "\n}\n"


def main():
    editions = json.loads((pb.OUT / "editions.json").read_text(encoding="utf-8"))
    files = build(editions, json.loads((pb.OUT / "labels.json").read_text(encoding="utf-8")))
    changed = []
    for name, text in files.items():  # everything is built and checked before the first file is written
        path = pb.ROOT / name
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            tmp = path.with_suffix(".tmp")
            tmp.write_text(text, encoding="utf-8")
            tmp.replace(path)
            changed.append(name)
    S = json.loads(files[PAGE])
    print(f"Data to {S['to']}: {len(S['years'])} years, {S['same_months']['issued']:,} permits so far this year. Changed files: {', '.join(changed) or 'none'}.")


# ---- Tests ----
def self_test():
    import tempfile
    from pathlib import Path
    W = pb.workbook
    grid = lambda rows: sheet_rows(W(rows), cols="ABCDEFGHI")  # noqa: E731
    H = ["Year", "Nationality", "New", "Renewal", "Total", "Refused", "Withdrawn"]
    rows, total = old_table(grid([H, [2017, None, 5, 2, 7, 1, 0], ["Dec", None, 1, 0, 1, 0, 0], [None, " India", 5, 2, 7, 1, 0]]), 2017)
    assert total["issued"] == 7 and rows == {"India": {"new": 5, "renewal": 2, "issued": 7, "refused": 1, "withdrawn": 0}}
    sec = [["Year", "Month", None, "New", "Renewal", "Total"], [2016, None, None, 24, 0, 24]]
    for m in pb.MONTHS:
        sec += [[None, m.title(), None, 2, 0, 1 if m == "jan" else 2], [None, None, "Catering", 1, 0, 1], [None, None, "Sport", 1, 0, 1]]
    assert old_months(grid(sec)) == [2] * 12  # January's printed total (1) is wrong; the rows count
    labels = {"sectors": [{"key": "F", "name": "Construction", "official": ["F - Construction"]}], "nationalities": {"India": ["Indian"]}, "notes": {}}
    out = pb.OUT
    with tempfile.TemporaryDirectory() as t:
        pb.OUT = Path(t)
        try:
            def edition(folder, books, status="checked"):
                (pb.OUT / "raw" / folder).mkdir(parents=True)
                for k, v in books.items():
                    (pb.OUT / "raw" / folder / f"{k}.xlsx").write_bytes(v)
                return {"period": folder[:7], "folder": folder, "published": "2026-03-02", "saved": "2026-03-03", "status": status, "files": [{"file": f"{k}.xlsx", "kind": k} for k in books]}
            E = ["Employer Name", "Jan", "Feb", "Total"]
            staff = [E, ["Acme Ltd", 50, 60, 110], ["Acme Limited", 40, 60, 100], ["ZED Ltd", 10, 0, 10], ["Total", 100, 120, 220]]
            a = edition("2026-02", pb.sample(employers=staff))
            b = edition("2026-02-2", pb.sample(102, employers=[E, ["Acme Ltd", 52, 60, 112], *staff[2:4], ["Total", 102, 120, 222]]))
            r = revisions([a, b])[0]
            assert r["total"] == [[1, 100, 102]] and r["sectors"] == {"F - Construction": [[1, 100, 102]]} and r["employers_changed"] == 1
            assert revisions([a, {**b, "status": "failed"}]) == [] and revisions([a, {**b, "period": "2027-02"}]) == []
            first, pb.FIRST_READ = FIRST, 2025
            globals()["FIRST"] = 2025
            try:
                last = edition("2025-02", pb.sample(200, 20, employers=[E, ["zed ltd", 200, 20, 220], ["Total", 200, 20, 220]]))
                files = build([last, a, b], labels)
                S = json.loads(files[PAGE])
                assert S["same_months"] == {"months": 2, "issued": 222, "against": [{"year": 2025, "issued": 220, "change_pct": 0.9}]}
                assert S["years"][1]["edition"] == "2026-02-2" and S["years"][1]["withdrawn"] is None
                assert next(c for c in S["counties"] if c["name"] == "Dublin")["issued"] == [195, 197]
                assert S["sectors"][0]["now"] == 222 and S["sectors"][0]["change"] == "+2 (+0.9%)" and len(S["revisions"]) == 1
                assert next(c for c in S["counties"] if c["name"] == "Dublin")["share"] == round(197 / 222 * 100, 1) and S["counties"][0]["name"] == "Dublin"
                assert versus(90, 100) == "−10 (−10.0%)" and versus(9, 3) == "+6" and versus(5, 5) == "no change"
                pair = [new_year(e, pb.load(e)) for e in (last, b)]
                P = employers(pair)
                assert P["left_out"] == {"names": 0, "issued": [0, 0]}
                for name in ("Mary Example", "Dr. Mary Example", "MARY O'EXAMPLE", "John & Mary Example", "Ms Maria Sa", "Li Teo", "Mary Example t/a Example Travel", "Mary Example (Horse Trainer)"):
                    assert not is_organisation(name), name
                for name in ("Mary Example Ltd", "Mary Example Ltd.T/A Cafe", "Example ULC", "Example U.C", "Example & Co.", "Example Nursing Home", "Example"):
                    assert is_organisation(name), name
                assert is_organisation("Example  and Example", {"example and example"})
                people = employers([{**y, "employers": {**y["employers"], "Mary Example": [2, 1]}} for y in pair])
                assert people["rows"] == P["rows"] and people["similar"] == P["similar"] and people["left_out"] == {"names": 1, "issued": [3, 3]}
                assert len(employers(pair, {fingerprint(" zed  LTD")})["rows"]) == 2  # removed on request, whatever the spelling
                assert ["ZED Ltd", [220, 10], "2026-01", 220] in P["rows"] and len(P["rows"]) == 3  # spaces and capitals join; Ltd and Limited don't
                assert [sorted(P["rows"][i][0] for i in g) for g in P["similar"]] == [["Acme Limited", "Acme Ltd"]]
                assert "2026,1,issued,Construction,F - Construction,102,2026-02-2,2026-03-02" in files["data/permits/sectors.csv"]
                build([last, a, {**b, "status": "failed"}], labels)  # a failed edition is passed over
                for bad, words in ((lambda: build([last, b], {**labels, "sectors": []}), "new sector wording"), (lambda: build([last, {**b, "status": "failed"}, {**b, "period": "2027-02"}], labels), "a year is missing"),
                                   (lambda: table(["x"], [["=1+1"]]), "starts with")):
                    try:
                        bad()
                        raise AssertionError(words)
                    except ValueError as e:
                        assert words in str(e), e
            finally:
                globals()["FIRST"], pb.FIRST_READ = first, 2020
        finally:
            pb.OUT = out
    print("Self-test passed.")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    else:
        try:
            employer_file() if "--employers" in sys.argv else main()
        except (ValueError, KeyError, StopIteration) as e:
            sys.exit(f"DATA NOT REBUILT (the last good files are unchanged): {e if isinstance(e, ValueError) else repr(e)}")
