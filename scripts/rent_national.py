"""The national average rent for new tenancies, from the RTB/ESRI Rent Index (rtb.ie), for the /rent/ hub.

The CSO's rent tables (used for every county and town page) have no national figure; the RTB publishes one every
quarter in its Rent Index, as a spreadsheet whose web address changes each time. This script finds the newest
"New Tenancies" spreadsheet on the RTB's Rent Index page, reads Table 1 (the national standardised average rent),
checks it, and writes _data/rent_national.json only if the figure changed.

If anything fails it exits with an error and writes nothing: the site keeps the last good figure, and the weekly
rent refresh opens the issue "Rent tool: national average not updated". Only Python's standard library is used.

  python3 scripts/rent_national.py              read the RTB page and update the figure
  python3 scripts/rent_national.py --self-test  check the spreadsheet reader on a tiny built-in example
"""
import datetime
import html
import io
import json
import os
import re
import sys
import urllib.request
import zipfile
import xml.etree.ElementTree as ET

PAGE = "https://rtb.ie/data-insights/rtb-research-reports/rtb-esri-rent-index/"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_data", "rent_national.json")
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
RID = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"
MONTHS = {"1": "January–March", "2": "April–June", "3": "July–September", "4": "October–December"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "malavnaik.com rent tool (weekly check)"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def links(page):
    """{link text: url} for every link on the page."""
    out = {}
    for href, text in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', page, re.S):
        out[html.unescape(re.sub(r"<[^>]+>|\s+", " ", text)).strip()] = html.unescape(href)
    return out


def sheet_rows(xlsx, name=None, cols="ABCDE"):
    """The rows of one sheet (the first, if no name) as lists of cell values (strings or numbers), read with the standard
    library. Also used by scripts/permits_build.py."""
    z = zipfile.ZipFile(io.BytesIO(xlsx))
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = {s.get("name").strip(): rels[s.get(RID)] for s in ET.fromstring(z.read("xl/workbook.xml")).find("m:sheets", NS)}
    if name is None:
        name = next(iter(sheets))
    if name not in sheets:
        raise ValueError(f"the spreadsheet has no sheet '{name}' (it has {sorted(sheets)})")
    target = sheets[name].lstrip("/")
    root = ET.fromstring(z.read(target if target.startswith("xl/") else "xl/" + target))
    rows = []
    for row in root.iter("{%s}row" % NS["m"]):
        cells = {}
        for c in row.findall("m:c", NS):
            col = re.match(r"[A-Z]+", c.get("r")).group(0)
            v = c.find("m:v", NS)
            if v is None:
                t = c.find("m:is", NS)  # an inline string
                cells[col] = "".join(x.text or "" for x in t.iter("{%s}t" % NS["m"])) if t is not None else None
            elif c.get("t") == "s":
                cells[col] = shared[int(v.text)]
            else:
                cells[col] = float(v.text) if c.get("t") != "str" else v.text
        rows.append([cells.get(k) for k in cols])
    return rows


def national(rows):
    """The latest quarter of Table 1: (period like '2026 Q2', rent, year-on-year % change). Raises ValueError."""
    header = next((r for r in rows if r[2] and "Standardised Average Rent" in str(r[2])), None)
    if not header or "Year-on-Year" not in str(header[4]):
        raise ValueError(f"Table 1's columns changed: {header}")
    data = [r for r in rows if isinstance(r[0], str) and re.fullmatch(r"\d{4} Q[1-4]", r[0].strip())]
    if not data:
        raise ValueError("Table 1 has no quarters in it")
    period, rent, yoy = data[-1][0].strip(), data[-1][2], data[-1][4]
    if not isinstance(rent, float) or not 800 <= rent <= 6000:
        raise ValueError(f"the national rent for {period} is {rent!r}, outside €800–€6,000")
    if not isinstance(yoy, float) or not -50 <= yoy <= 50:
        raise ValueError(f"the year-on-year change for {period} is {yoy!r}, outside -50% to +50%")
    return period, rent, yoy


def main():
    page = get(PAGE).decode("utf-8", "replace")
    found = links(page)
    table = next((u for t, u in found.items() if "New Tenancies" in t and u.lower().endswith(".xlsx")), None)
    report = next((u for t, u in found.items() if re.search(r"Rent Index Q[1-4] \d{4} Report", t) and u.lower().endswith(".pdf")), None)
    if not table:
        raise ValueError(f"no 'New Tenancies' spreadsheet link on {PAGE} (the RTB may have changed the page)")
    period, rent, yoy = national(sheet_rows(get(table), "Table 1"))
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    if old and period < old["period"]:
        raise ValueError(f"the latest quarter went backwards, from {old['period']} to {period}")
    new = {"period": period, "label": f"{MONTHS[period[-1]]} {period[:4]}", "rent": round(rent), "rent_eur": f"€{round(rent):,}",
           "yoy_pct": round(yoy, 1), "source": "RTB/ESRI Rent Index, new tenancies, national standardised average rent",
           "page_url": PAGE, "table_url": table, "report_url": report or PAGE}
    if {k: old.get(k) for k in new} == new:
        print(f"No change: national average {new['rent_eur']} for {period}.")
        return
    new["updated"] = datetime.date.today().isoformat()
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(json.dumps(new, indent=1, ensure_ascii=False) + "\n")
    os.replace(tmp, OUT)  # swap in whole, so a crash never leaves half a file
    print(f"Updated: national average {new['rent_eur']} a month for {period} ({new['yoy_pct']:+}% on a year).")


def self_test():
    """Build a tiny spreadsheet shaped like the RTB's Table 1 and read it back."""
    shared = ["Period ", "Index", "Standardised Average Rent in New Tenancies (€)", "Quarter-on-Quarter % Change",
              "Year-on-Year % Change", "2026 Q1", "2026 Q2"]
    cell = lambda r, c, v: (f'<c r="{c}{r}" t="s"><v>{shared.index(v)}</v></c>' if isinstance(v, str) else f'<c r="{c}{r}"><v>{v}</v></c>')
    rows = [["Period ", "Index", "Standardised Average Rent in New Tenancies (€)", "Quarter-on-Quarter % Change", "Year-on-Year % Change"],
            ["2026 Q1", 186, 1842.33, 4.6, 9.3], ["2026 Q2", 197, 1952.9399, 6, 12.8]]
    sheet = "".join(f'<row r="{i}">' + "".join(cell(i, c, v) for c, v in zip("ABCDE", r)) + "</row>" for i, r in enumerate(rows, 1))
    m = NS["m"]
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("xl/workbook.xml", f'<workbook xmlns="{m}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                   f'<sheets><sheet name="Contents" sheetId="1" r:id="rId1"/><sheet name="Table 1 " sheetId="2" r:id="rId2"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
                   '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>')
        z.writestr("xl/sharedStrings.xml", f'<sst xmlns="{m}">' + "".join(f"<si><t>{html.escape(s)}</t></si>" for s in shared) + "</sst>")
        z.writestr("xl/worksheets/sheet1.xml", f'<worksheet xmlns="{m}"><sheetData/></worksheet>')
        z.writestr("xl/worksheets/sheet2.xml", f'<worksheet xmlns="{m}"><sheetData>{sheet}</sheetData></worksheet>')
    assert national(sheet_rows(buf.getvalue(), "Table 1")) == ("2026 Q2", 1952.9399, 12.8)
    try:
        national([rows[0], ["2026 Q2", 197, 12.0, 6, 12.8]])
        raise AssertionError("a rent of €12 should be refused")
    except ValueError:
        pass
    assert links('<a href="/x.xlsx">Table for RTB &#8211; New Tenancies Q2 2026</a>') == {"Table for RTB – New Tenancies Q2 2026": "/x.xlsx"}
    print("Self-test passed.")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    else:
        try:
            main()
        except Exception as e:  # network, page or spreadsheet problem: keep the last good figure
            sys.exit(f"NATIONAL FIGURE NOT UPDATED (the site keeps the last one): {e}")
