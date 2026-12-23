"""Save and check the official employment permit workbooks (Department of Enterprise, Tourism and Employment).

The Department publishes four workbooks a year (employers, sector, nationality, county) and overwrites them every month,
so an edition that isn't saved is gone. This script finds the newest ones, saves any new edition untouched in
data/permits/raw/<last month covered>/, then checks it and lists it in data/permits/editions.json. It saves first and checks
second, so a fault never costs an edition. Nothing here changes a page.

  python3 scripts/permits_build.py              save and check the newest edition (the two newest years)
  python3 scripts/permits_build.py --all-years  the same for every year since 2009 (used once, December 2026)
  python3 scripts/permits_build.py --accept     as the first, after a person has confirmed that unusual figures are real
  python3 scripts/permits_build.py --self-test  offline tests of the reader and the checks

It ends with an error if the newest edition fails a check. Only Python's standard library is used.
How to fix a failed run: docs/permits-runbook.md
"""
import calendar
import collections
import datetime
import hashlib
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from rent_national import sheet_rows

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data/permits"
HOST = "https://enterprise.gov.ie"
INDEX = HOST + "/en/what-we-do/workplace-and-skills/employment-permits/statistics/"
KINDS = ("employers", "sector", "nationality", "county")
MONTHS = [m.lower() for m in calendar.month_abbr[1:]]
COUNTIES = set("Carlow Cavan Clare Cork Donegal Dublin Galway Kerry Kildare Kilkenny Laois Leitrim Limerick Longford Louth Mayo "
               "Meath Monaghan Offaly Roscommon Sligo Tipperary Waterford Westmeath Wexford Wicklow".split())
FIRST_READ = 2020  # older workbooks have other layouts: they are saved, not read


# ---- Finding and downloading ----
def get(url):
    """(content, the day the server says the file last changed). Only ever from the Department's own site."""
    if not url.startswith(HOST + "/"):
        raise ValueError(f"refusing an address outside {HOST}: {url}")
    req = urllib.request.Request(urllib.parse.quote(url, safe=":/%"), headers={"User-Agent": "Mozilla/5.0 (compatible; statistics-archive/1.0)"})
    with urllib.request.urlopen(req, timeout=60) as r:
        if not r.geturl().startswith(HOST + "/"):
            raise ValueError(f"{url} now forwards to {r.geturl()}")
        changed = r.headers.get("Last-Modified")
        return r.read(), str(datetime.datetime.strptime(changed[5:16], "%d %b %Y").date()) if changed else None


def year_pages(page):
    """{year: address} from the statistics index. One old page is spelt "Statisitcs"."""
    found = re.findall(r'href="([^"]*employment-permit-stati[a-z]*-(\d{4})\.html)"', page, re.I)
    return {int(y): urllib.parse.urljoin(HOST, html.unescape(u)) for u, y in found}


def workbook_links(page):
    return list(dict.fromkeys(urllib.parse.urljoin(HOST, html.unescape(u)) for u in re.findall(r'href="([^"]+\.xlsx?)"', page, re.I)))


def published(page):
    m = re.search(r'article-date[^>]*>\s*(\d{1,2})(?:st|nd|rd|th)\s(\w+)\s(\d{4})', page)
    return str(datetime.datetime.strptime(" ".join(m.groups()), "%d %B %Y").date()) if m else None


# ---- Reading ----
def month(cell):
    """'January', 'Jan' or 'Permits Issued Jan' -> 1; anything else -> None."""
    word = re.sub(r"^permits issued", "", str(cell or "").strip().lower()).strip()
    word = "sep" if word == "sept" else word
    return MONTHS.index(word[:3]) + 1 if word[:3] in MONTHS and word in (word[:3], calendar.month_name[MONTHS.index(word[:3]) + 1].lower()) else None


def whole(v, where):
    if v is None:
        return 0
    if not isinstance(v, float) or v < 0 or v != int(v):
        raise ValueError(f"{where} is {v!r}, not a whole number of permits")
    return int(v)


def read(xlsx):
    """One workbook, recognised by its headings: {"kind", "months", "rows": {name: [figures]}, "total": [figures]}.

    Figures are one per month then the row's total (employers, sector), or issued then refused (nationality, county)."""
    if xlsx[:2] != b"PK":
        raise ValueError("it is not an .xlsx spreadsheet")
    if b"vbaProject" in xlsx:
        raise ValueError("it contains macros, which these workbooks never do")
    grid = sheet_rows(xlsx, cols="ABCDEFGHIJKLMNOP")
    low = lambda v: str(v or "").strip().lower()  # noqa: E731
    head = next((r for r in grid[:6] if sum(1 for c in r if month(c)) >= 1 or low(r[1]) == "issued"), None)
    if head is None:
        raise ValueError("no heading row with months or 'Issued' was found")
    months = {month(c): i for i, c in enumerate(head) if month(c)}
    if months:
        if sorted(months) != list(range(1, len(months) + 1)):
            raise ValueError(f"its months are {sorted(months)}, not January onwards without a gap")
        last = next((i for r in grid[:4] for i, c in enumerate(r) if i and low(c) in ("grand total", "total")), None)
        cols = [months[m] for m in sorted(months)] + [last]
    else:
        cols = [1, next((i for i, c in enumerate(head) if low(c) == "refused"), None)]
    if None in cols:
        raise ValueError("its 'Total' or 'Refused' column is missing")
    rows, total = {}, None
    # Messages give row numbers, never names: some employers are private people, and messages end up in public issues.
    for i, r in enumerate(grid[grid.index(head) + 1:], grid.index(head) + 2):
        if not any(isinstance(r[c], float) for c in cols):  # an empty row, or a second heading row
            if any(r[c] not in (None, "") and low(r[c]) not in ("issued", "grand total") for c in cols):
                raise ValueError(f"row {i} holds words where figures should be")
            continue
        name = re.sub(r"\s+", " ", str(r[0] or "")).strip()
        figures = [whole(r[c], f"a figure in row {i}") for c in cols]
        if name.lower() in ("grand total", "total"):
            if total:
                raise ValueError("it has two total rows")
            total = figures
        elif not name:
            raise ValueError(f"row {i} has figures but no name")
        else:  # names that differ only in spaces are one row; `dup` below reports real repeats
            rows.setdefault(name, []).append((str(r[0]), figures))
    if not total or not rows:
        raise ValueError("it has no total row, or no rows at all")
    dup = [n for n, v in rows.items() if len({raw for raw, _ in v}) < len(v)]
    if dup:
        raise ValueError(f"{len(dup)} names are listed twice")
    rows = {n: [sum(x) for x in zip(*(f for _, f in v))] for n, v in rows.items()}
    coded = sum(1 for n in rows if re.match(r"[A-T] ?- ", n))  # most rows, not any: an employer can be called "A - Something"
    kind = ("sector" if coded > len(rows) / 2 else "employers") if months else \
        "county" if len(COUNTIES & set(rows)) > 13 else "nationality"
    return {"kind": kind, "months": len(months), "rows": rows, "total": total}


# ---- Checking ----
def faults(books):
    """What is wrong inside one edition: the figures must add up, and the four workbooks must agree."""
    out = []
    for kind, b in books.items():
        sums = [sum(x) for x in zip(*b["rows"].values())]
        if sums != b["total"]:
            out.append(f"{kind}: the rows add up to {sums[-1] if b['months'] else sums[0]:,}, but the total row says {b['total'][-1] if b['months'] else b['total'][0]:,}"
                       if (sums[-1], sums[0]) != (b["total"][-1], b["total"][0]) else f"{kind}: a month's rows don't add up to its total")
        if b["months"]:
            bad = [n for n, f in b["rows"].items() if sum(f[:-1]) != f[-1]]
            if bad:
                out.append(f"{kind}: {len(bad)} rows have months that don't add up to their total")
    e, s, n, c = (books[k] for k in KINDS)
    if e["total"] != s["total"]:
        out.append(f"employers and sector disagree on the monthly totals: {e['total']} and {s['total']}")
    if n["total"] != c["total"]:
        out.append(f"nationality and county disagree on issued and refused: {n['total']} and {c['total']}")
    if e["total"][-1] != n["total"][0]:
        out.append(f"employers says {e['total'][-1]:,} permits, nationality says {n['total'][0]:,}")
    return out


def unusual(new, before, last_year):
    """Figures that are possible but odd enough for a person to look. before: this year's previous edition (or None)."""
    out, e = [], new["employers"]
    if before:
        old = before["employers"]
        if e["months"] < old["months"]:
            return [f"it covers {e['months']} months, but the last edition covered {old['months']}"]
        for m in range(old["months"]):
            a, b = old["total"][m], e["total"][m]
            if abs(b - a) > a * 0.05:
                out.append(f"{calendar.month_name[m + 1]} changed from {a:,} to {b:,} permits, more than 5%")
        if len(e["rows"]) < len(old["rows"]):
            out.append(f"the employer list got shorter, from {len(old['rows']):,} to {len(e['rows']):,} names")
    recent = ((last_year["employers"]["total"][:-1] if last_year else []) + e["total"][:-2])[-12:]
    if len(recent) == 12:
        mean, latest = sum(recent) / 12, e["total"][-2]
        if not mean * 0.4 <= latest <= mean * 2:
            out.append(f"{calendar.month_name[e['months']]} has {latest:,} permits; the 12 months before it averaged {mean:,.0f}")
    missing = COUNTIES - set(new["county"]["rows"])
    if missing:
        out.append(f"counties missing: {', '.join(sorted(missing))}")
    letters = {n[0] for n in new["sector"]["rows"]}  # the Department rewords names (2025), but the letter codes stay
    for old in (before, last_year):
        if old:
            fresh = letters - {n[0] for n in old["sector"]["rows"]}
            if fresh - {"N"}:  # N is also "No Sector Entered"
                out.append(f"new sector codes: {', '.join(sorted(fresh))}")
            break
    return out


# ---- One year's edition ----
def load(entry):
    """The four workbooks of a saved edition, read again from the saved copies."""
    books = [read((OUT / "raw" / entry["folder"] / f["file"]).read_bytes()) for f in entry["files"]]
    return {b["kind"]: b for b in books}


def good(editions, year):
    """The newest edition of a year that passed its checks, read, or None."""
    e = next((e for e in reversed(editions) if e["period"][:4] == str(year) and e["status"] == "checked"), None)
    return load(e) if e else None


def examine(entry, files, editions, accept):
    """Read and check the files; fills in the entry's status, totals and problems."""
    year = int(entry["period"][:4]) if entry["period"] else None
    try:
        books = {}
        for f, data in files:
            try:
                b = read(data)
            except Exception as e:  # noqa: BLE001  any fault in the file is reported with its name
                raise ValueError(f"{f['file']}: {e}") from e
            f["kind"] = b["kind"]
            if b["kind"] in books:
                raise ValueError(f"two workbooks look like the {b['kind']} one")
            books[b["kind"]] = b
        wrong = faults(books) if len(books) == 4 else [f"there are {len(books)} workbooks instead of 4"]
        if set(KINDS) <= set(books):
            entry.update(issued=books["nationality"]["total"][0], refused=books["nationality"]["total"][1], employers=len(books["employers"]["rows"]))
        odd = [] if wrong else unusual(books, good(editions, year), good(editions, year - 1))
    except ValueError as e:
        wrong, odd = [str(e)], []
    entry.pop("accepted", None)
    if odd and accept and not wrong:
        entry["accepted"], odd = odd, []
    entry.update(status="failed" if wrong or odd else "checked", problems=wrong + [f"unusual: {o}" for o in odd])


def period_of(files, year):
    """'2026-11': the last month covered, from whichever workbook has months. Falls back to the year alone."""
    if year < FIRST_READ:
        return f"{year}-12"
    for _, data in files:
        try:
            n = read(data)["months"]
        except Exception:  # noqa: BLE001  examine() reports it
            continue
        if n:
            return f"{year}-{n:02d}"
    return f"{year}-unread"


def save(year, page_url, editions, accept):
    """Save this year's workbooks if they are new, check them, and return the edition's entry."""
    page = get(page_url)[0].decode("utf-8", "replace")
    urls = workbook_links(page)
    if not urls:
        raise ValueError(f"no spreadsheets are linked on {page_url}")
    files = []
    for u in urls:
        data, changed = get(u)
        files.append(({"file": urllib.parse.unquote(u.rsplit("/", 1)[1]), "url": u, "changed": changed, "bytes": len(data),
                       "sha256": hashlib.sha256(data).hexdigest()}, data))
    prints = {f["sha256"] for f, _ in files}
    entry = next((e for e in editions if {f["sha256"] for f in e["files"]} == prints), None)
    if entry:
        print(f"{year}: nothing new. The edition to {entry['period']} is already saved ({entry['status']}).")
        if entry["status"] == "failed":  # the checks may have been fixed, or the figures accepted
            data = {f["sha256"]: d for f, d in files}
            examine(entry, [(f, data[f["sha256"]]) for f in entry["files"]], editions, accept)
        return entry
    period = period_of(files, year)
    folder, n = period, 1
    while (OUT / "raw" / folder).exists():  # the same months published again with other figures: keep both
        n += 1
        folder = f"{period}-{n}"
    (OUT / "raw" / folder).mkdir(parents=True)
    for f, data in files:
        (OUT / "raw" / folder / Path(f["file"]).name).write_bytes(data)
    entry = {"period": period, "folder": folder, "page": page_url, "published": published(page), "saved": str(datetime.date.today()),
             "status": "saved", "problems": [], "files": [f for f, _ in files]}
    if year >= FIRST_READ:
        examine(entry, files, editions, accept)
    editions.append(entry)
    editions.sort(key=lambda e: (e["period"], len(e["folder"]), e["folder"]))
    print(f"{year}: NEW edition saved, covering up to {period} ({len(files)} workbooks, published {entry['published']}, {entry['status']}).")
    return entry


def main(args):
    listing = OUT / "editions.json"
    editions = json.loads(listing.read_text(encoding="utf-8")) if listing.exists() else []
    pages = year_pages(get(INDEX)[0].decode("utf-8", "replace"))
    if not pages:
        raise ValueError(f"no yearly publications are linked on {INDEX}")
    years = sorted(pages) if "--all-years" in args else sorted(pages)[-2:]  # two: a year can be corrected after it ends
    failed = []
    for y in years:
        try:
            e = save(y, pages[y], editions, "--accept" in args)
        except Exception as x:  # noqa: BLE001  one year's trouble must not stop the other from being saved
            failed.append(f"{y}: could not be downloaded or saved: {x}")
            continue
        tmp = listing.with_suffix(".tmp")  # after every year, so an interrupted run leaves no saved edition unlisted
        tmp.write_text(json.dumps(editions, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
        tmp.replace(listing)  # swap in whole, so a crash never leaves half a file
        for p in e["problems"]:
            print(f"  {y} CHECK FAILED: {p}")
        if e["problems"] and y in sorted(pages)[-2:]:
            failed += [f"{y}: {p}" for p in e["problems"]]
    if failed:
        sys.exit("FAILED:\n" + "\n".join(failed))
    print("All checks passed.")


# ---- Tests ----
def workbook(rows):
    """A tiny .xlsx in memory, with words typed directly in the cells."""
    import io
    import zipfile
    m, r = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    cell = lambda i, c, v: "" if v is None else f'<c r="{c}{i}"><v>{v}</v></c>' if isinstance(v, (int, float)) else \
        f'<c r="{c}{i}" t="inlineStr"><is><t>{html.escape(v)}</t></is></c>'  # noqa: E731
    body = "".join(f'<row r="{i}">' + "".join(cell(i, c, v) for c, v in zip("ABCDEFGHIJKLMNOP", row)) + "</row>" for i, row in enumerate(rows, 1))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("xl/workbook.xml", f'<workbook xmlns="{m}" xmlns:r="{r}"><sheets><sheet name="Export" sheetId="1" r:id="a"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="a" Target="worksheets/s.xml"/></Relationships>')
        z.writestr("xl/worksheets/s.xml", f'<worksheet xmlns="{m}"><sheetData>{body}</sheetData></worksheet>')
    return buf.getvalue()


def sample(jan=100, feb=120, **swap):
    """A small, correct edition: two months, four workbooks. Pass e.g. sector=[rows] to damage one."""
    t = jan + feb
    counties = [["Dublin", t - 25, 7]] + [[n, 1, None] for n in sorted(COUNTIES - {"Dublin"})]
    books = {"employers": [["Employer Name", "Permits Issued Jan", "Permits Issued Feb", "Total"], ["Acme Ltd", jan - 1, feb, t - 1], ["Zed  Ltd", 1, None, 1], ["Total", jan, feb, t]],
             "sector": [[None, None, "Jan", "Feb"], ["Economic Sector", "Grand Total", "Issued", "Issued"], ["Grand Total", t, jan, feb], ["F - Construction", t, jan, feb]],
             "nationality": [[None, 2026.0, None], ["Nationality", "Issued", "Refused"], ["Grand Total", t, 7], ["India", t, 7]],
             "county": [[None, "Issued", "Refused"], ["Grand Total", t, 7], *counties]}
    return {k: workbook(swap.get(k, v)) for k, v in books.items()}


def self_test():
    global OUT, get
    import tempfile
    readall = lambda s: {b["kind"]: b for b in map(read, s.values())}  # noqa: E731
    ok = readall(sample())
    assert set(ok) == set(KINDS) and faults(ok) == [] and unusual(ok, None, None) == []
    assert ok["employers"]["rows"]["Zed Ltd"] == [1, 0, 1] and ok["employers"]["total"] == [100, 120, 220]
    assert month("Permits Issued Sep") == 9 and month("September") == 9 and month("Mayo") is None and month("Marine Ltd") is None
    # damaged editions
    E = ["Employer Name", "Jan", "Feb", "Total"]
    def refused(rows, words):  # noqa: E306
        try:
            read(workbook(rows))
        except ValueError as e:
            assert words in str(e), e
        else:
            raise AssertionError(f"should have been refused: {words}")
    assert read(workbook([E, ["A - Z Ltd", 1, 2, 3], ["B Ltd", 1, 2, 3], ["Total", 2, 4, 6]]))["kind"] == "employers"
    refused([E, ["A", -1, 2, 1], ["Total", -1, 2, 1]], "whole number")
    refused([E, ["A", 1.5, 2, 3.5], ["Total", 1.5, 2, 3.5]], "whole number")
    refused([E, ["A", "n/a", 2, 2], ["Total", 0, 2, 2]], "whole number")
    refused([E, ["A", 1, 2, 3], ["A", 1, 2, 3], ["Total", 2, 4, 6]], "listed twice")
    refused([E, [None, 1, 2, 3], ["Total", 1, 2, 3]], "but no name")
    refused([E, ["A", 1, 2, 3]], "no total row")
    refused([["Employer Name", "Jan", "Mar", "Total"], ["A", 1, 2, 3], ["Total", 1, 2, 3]], "without a gap")
    refused([["Name", "Something else"], ["A", 1]], "no heading row")
    try:
        read(b"<html>Sorry</html>")
        raise AssertionError("a web page is not a workbook")
    except ValueError as e:
        assert "not an .xlsx" in str(e)
    assert "add up" in faults(readall(sample(employers=[E, ["A", 100, 119, 219], ["Total", 100, 120, 220]])))[0]
    assert any("months that don't add up" in f for f in faults(readall(sample(employers=[E, ["A", 99, 120, 220], ["B", 1, 0, 0], ["Total", 100, 120, 220]]))))
    assert any("disagree on the monthly" in f for f in faults(readall(sample(sector=[E, ["F - Construction", 101, 119, 220], ["Total", 101, 119, 220]]))))
    # odd but possible
    year = {"employers": {"total": [100] * 12 + [1200], "rows": {}, "months": 12}, "sector": {"rows": {"F - Construction": 0}}}
    assert unusual(ok, None, year) == [] and "averaged" in unusual(readall(sample(100, 900)), None, year)[0]
    assert "more than 5%" in unusual(readall(sample(90)), ok, None)[0] and unusual(readall(sample(103)), ok, None) == []
    assert "new sector codes: G" in unusual(readall(sample(sector=[E, ["G - Trade", 100, 120, 220], ["Total", 100, 120, 220]])), None, year)[0]
    # links and dates
    assert published('<p class="article-date article-date--larger">2nd\xa0December\xa02026\xa0\xa0|') == "2026-12-02"
    assert year_pages('<a href="/en/Publications/Employment-Permit-Statisitcs-2013.html">') == {2013: HOST + "/en/Publications/Employment-Permit-Statisitcs-2013.html"}
    for bad in ("https://example.com/x.xlsx", "http://enterprise.gov.ie/x", "https://enterprise.gov.ie.example.com/x"):
        try:
            get(bad)
            raise AssertionError(bad)
        except ValueError:
            pass
    # whole runs, with a pretend website: new, unchanged, corrected, broken, accepted
    real, web = get, {}
    def publish(books, day="2nd March 2026"):  # noqa: E306
        web[INDEX] = b'<a href="/en/publications/employment-permit-statistics-2026.html">'
        web[HOST + "/en/publications/employment-permit-statistics-2026.html"] = (f'<p class="article-date x">{day} |' + "".join(f'<a href="/f/{k}.xlsx">' for k in books)).encode()
        web.update({f"{HOST}/f/{k}.xlsx": v for k, v in books.items()})
    def run(*args):  # noqa: E306
        try:
            main(list(args))
            return ""
        except SystemExit as e:
            return str(e)
    out, stdout = OUT, sys.stdout
    with tempfile.TemporaryDirectory() as t:
        OUT, get = Path(t), lambda u: (web[u], "2026-03-02")
        import io
        sys.stdout = io.StringIO()
        try:
            state = lambda: [(e["folder"], e["status"]) for e in json.loads((OUT / "editions.json").read_text())]  # noqa: E731
            first = sample()
            publish(first)
            assert run() == "" and state() == [("2026-02", "checked")]
            assert run() == "" and len(state()) == 1  # nothing new
            publish(sample(102))
            assert run() == "" and state() == [("2026-02", "checked"), ("2026-02-2", "checked")]  # corrected: both kept
            assert (OUT / "raw/2026-02/employers.xlsx").read_bytes() == first["employers"]
            publish({**sample(103), "sector": sample(104)["sector"]})  # half-finished publication
            assert "disagree" in run() and state()[-1] == ("2026-02-3", "failed") and "disagree" in run() and len(state()) == 3
            publish({**sample(103), "county": b"<html>"})
            assert "county.xlsx: it is not" in run() and (OUT / "raw/2026-02-4/county.xlsx").exists()
            publish(sample(150))
            assert "more than 5%" in run() and run("--accept") == "" and state()[-1] == ("2026-02-5", "checked") and run() == ""
        finally:
            sys.stdout, OUT, get = stdout, out, real
    print("Self-test passed.")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    else:
        main(sys.argv[1:])
