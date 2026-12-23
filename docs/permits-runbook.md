# Employment permits runbook

The Department of Enterprise, Tourism and Employment publishes four workbooks a year on employment permits (employers,
sector, nationality, county). It overwrites them every month and changes earlier months without a notice. This job keeps a
copy of every edition, and turns them into the figures on /employment-permits/.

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

After a good save, `scripts/permits_data.py` rebuilds these from the saved editions. If they changed, the
job starts **Deploy site to Pages** by itself, and /employment-permits/ shows them a few minutes later.

- `_data/permits.json`: everything the page shows. Every year since 2011 with its months, sectors since 2020, counties, nationalities,
  the newest year against earlier ones **over the same months only**, and which published months changed in a later edition.
- `data/permits/totals.csv`, `sectors.csv`, `counties.csv`, `nationalities.csv`: the page's downloads. Each row has the Department's own
  label, the edition it came from and its publication date; `editions.json` has that edition's download date and fingerprint.
- `data/permits/labels.json`: every label that is tidied, the note on every known fault, the fingerprints of names removed on
  request, and `organisations`: organisations the privacy rule would leave out, added after a person looked. This is the only one of these files to edit by hand.
- `data/permits/employers.json`: the employer search. Names that may belong to a private person are left out and only counted
  (`left_out`; the rule is `is_organisation()` in `scripts/permits_data.py`). It is **not kept in the repository**: every deploy builds it again from the editions the page shows (`python3 scripts/permits_data.py --employers`).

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

## Take back a bad edition

If figures are live and turn out to be wrong, tell Claude Code: "Hold the newest employment permits edition, the figures are wrong."
It sets that edition's `status` to `held` in `data/permits/editions.json`, runs `python3 scripts/permits_data.py` and publishes. The page
goes back to the edition before it. The workbooks stay in the archive, and the monthly job doesn't bring the held edition back; a
corrected edition from the Department is picked up as usual. Undoing the commit instead is not enough: the next run would save the
same files again.

## Nothing happened this month

Every Monday, and after each deploy, **Site health** checks two things: that the newest month ended no more than 45 days ago, and that
the live page shows the newest saved figures. If not, it opens the issue "Site health: Employment permit figures are old".

## Known faults in the Department's older workbooks

- **2020** is marked `failed` for ever: 16 employer rows have a total that doesn't match their months. The months are right.
- **2009 to 2019** are saved but not read yet (`saved`): their layout differs. The 2019 employer workbook has no August, and
  the 2009 and 2010 workbooks disagree with each other on the yearly total.
- Sector names were reworded in 2025; the letter codes stayed the same. Before 2020 the sectors were a different set.
