# Employment permits runbook

The Department of Enterprise, Tourism and Employment publishes four workbooks a year on employment permits (employers,
sector, nationality, county). It overwrites them every month and changes earlier months without a notice. This job keeps a
copy of every edition. It never changes a page on the website.

## What runs, and when

- **Workflow:** GitHub → **Actions** → **Employment permits save** (`.github/workflows/permits-refresh.yml`), on the 3rd, 5th,
  8th and 12th of each month at 10:37 UTC, or whenever you press **Run workflow**.
- **Script:** `scripts/permits_build.py`. It finds the two newest years on the Department's statistics page, saves any new
  edition, then checks it. If nothing changed, it stops.
- **Where things live:** `data/permits/raw/2026-11/` holds the four original workbooks covering January to November 2026.
  A second folder such as `2026-11-2` means the Department published the same months again with other figures; both are kept.
  Never edit or delete these. `data/permits/editions.json` lists every edition: address, dates, fingerprint (SHA-256), totals
  and check result.

## The tidy figures

After a good save, `scripts/permits_data.py` rebuilds these files in `data/permits/` from the saved editions. No page uses them
yet; the new page (Phase 3) will.

- `summary.json`: every year since 2011 with its months, sectors since 2020, counties, nationalities, and the newest year
  compared with each earlier one **over the same months only**.
- `revisions.json`: which published months changed in a later edition. It stays empty until a second edition of a year is saved.
- `totals.csv`, `sectors.csv`, `counties.csv`, `nationalities.csv`: the same figures as tables. Each row has the Department's own label,
  the edition it came from and its publication date; `editions.json` has that edition's download date and fingerprint.
- `labels.json`: every label that is tidied, and the note on every known fault. This is the only one of these files to edit by hand.
- `employers.json`: every employer name since 2020, with yearly totals and the last month it appears. It names private people too, so
  it is **not kept in the repository**; `python3 scripts/permits_data.py` makes it again in seconds.

Employers are joined only when names differ in spaces or capitals. Names that differ in "Ltd", "UC" and the like stay separate and are
listed as similar, because the same words can be two companies. A sector is never worked out from an employer's name.

If the rebuild fails, the last good files stay as they were and the issue below says why.

## What is checked

The figures are whole numbers, months run from January without a gap, every row and column adds up, no name is listed twice,
and all four workbooks agree. **Unusual** means the figures add up but need a person to look: an earlier month moved by more
than 5%, the newest month is under 40% or over 200% of the year before it, the employer list got shorter, a county is missing,
or there is a new sector code.

## It failed

Follow the issue "Employment permits: monthly save failed". It gives the reason and the next step, and closes itself after a
good run. Workbooks that could be downloaded are saved even when a check fails.

## Known faults in the Department's older workbooks

- **2020** is marked `failed` for ever: 16 employer rows have a total that doesn't match their months. The months are right.
- **2009 to 2019** are saved but not read yet (`saved`): their layout differs. The 2019 employer workbook has no August, and
  the 2009 and 2010 workbooks disagree with each other on the yearly total.
- Sector names were reworded in 2025; the letter codes stayed the same. Before 2020 the sectors were a different set.
