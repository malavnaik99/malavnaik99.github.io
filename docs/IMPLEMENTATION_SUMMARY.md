# What changed, 24 December 2026

Starting point: main at `c51622b`. The audit used is `docs/audit-2026-12/MASTER_UX_AUDIT.md` (the brief called it `FIVE_PRODUCT_UX_AUDIT.md`).
Nothing was added to the site's running parts except one font file. No address changed. No feature, dataset, filter or calculation was removed.

## What was found first

- The site already had one design system with central settings, and all five tools had been rebuilt and audited in the days before. So layouts were kept and the work went into identity, discoverability, languages and the audit's open items.
- **Gujarati was not implemented.** The button opened Google Translate's copy of the page.
- **There is no Google Analytics or consent banner.** Visits are counted by GoatCounter without cookies. An old, unused branch (`cookie-consent-banner`, 10 November) has a banner; it was left alone.

## Changes

| Area | Before | Now |
|---|---|---|
| Colours | Ivory, ink, cobalt blue; rent page in its own green | Neutral white, emerald, forest, and orange for "you are here" and "look at this". Dark mode has its own palette |
| Share pictures and project icons | Black and blue | Forest and emerald (44 cards, the main banner, 9 icons) |
| Stylesheet | One file, 51 KB sent to every page | 23 KB for every page, plus 3 to 10 KB on the pages of one product |
| Home page | Two of the five tools, in section 10 of 11 | All five in section 3, each with a live figure. One section fewer elsewhere, so the page isn't longer in sections |
| Footer | No tools | "Free tools" on every page |
| Languages | English, and a Google Translate button | English, Gujarati and Hindi menu; 12 new pages (home and five guides in each language) |
| Privacy page | Didn't mention Google Translate | Says what happens when someone chooses automatic translation |

## Audit items that were open

| # | Item | Result |
|---|---|---|
| 16 | Cost Rental repeats "0" | Fixed: "Counties with open homes" and empty count badges are hidden while nothing is open |
| 17 | Trade section bar doesn't show where you are | Fixed; the permits page uses the same shared code now |
| 18 | On phones, an employer's history is only a tiny chart | Improved: last year's figure is written in the row |
| 19 | One stylesheet for every page | Fixed (above) |
| 20 | Main content slower than 2.5 s | Fixed in the lab for all English pages measured (QA_REPORT.md) |

Also fixed: 47 links in the immigration stamps table whose spoken name didn't match their text; the embeddable rent box uses the new colours.

## Decisions worth knowing

- **Orange is used less than asked in light mode.** `#F28C28` on a light page is 2.3:1, too faint for text or lines, so light mode uses a deeper orange (`#C8620A`).
- **Free Parking keeps road-sign blue** for "free" marks, and BREAK RSA keeps its game colours. Both mean something there.
- **The tools' own screens stay in English.** They hold about 14,000 words and 1,100 script phrases, some about legal eligibility. Guides in Gujarati and Hindi explain them instead, and say so.
- **New translations are hidden from Google until a person has checked them.**

## Files

New: `_data/i18n/` (3), `_data/translations.yml`, `_includes/i18n/` (3), `_includes/lang-menu.html`, `tools-list.html`, `tool-figure.html`, `gu/` and `hi/` (12 pages),
`assets/cost-rental.css`, `free-parking.css`, `india-eu-trade.css`, `permits.css`, `rsa.css`, the Hindi font, `scripts/i18n_check.py`, `scripts/lang_test.js`, `REVIEW-translations.md`.
Moved: `docs/redesign/DESIGN-SYSTEM.md` to `docs/DESIGN_SYSTEM.md`. Main edits: `_layouts/default.html`, `index.md`, `assets/site.css`, `assets/site.js`.
