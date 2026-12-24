# Test results, 24 December 2026

Run on a local copy built with the same steps as the live deploy. **The live site was not changed or re-tested**; run the browser tests against
it after publishing.

## Build and checks

Production build: passed, with all the deploy's own checks (identity, colours, project numbers, tax and rent sums, scheme files, parking
rules, trade data, permit figures, page counts, résumé, alt text).

## Browser tests (Chromium)

| Test | Before | After |
|---|---|---|
| `rent_test.js` (40 saved links, sums, compare, CSV, errors, place pages) | 1 failed at random (test fault) | passed |
| `parking_finder_test.js` | passed | passed |
| `permits_test.js` | passed (74 checks) | passed |
| `trade_finder_browser_test.js` (240 choices) | passed | passed |
| `theme_test.js` (theme, header, footer, menu) | passed | passed |
| `products_test.js` (new) | – | passed, also on a build dated 8 December with 11 schemes open: counts agree at 31 moments |

Coverage of the brief's 16 points: loading, navigation, search, filters, sorting, addresses, calculators, charts, map markers, downloads, empty
states, failed data, themes, phone menu and keyboard are in the tests above. Official links on scheme pages are compared with the
scheme files in every deploy; whether outside sites answer is checked by the weekly Site health job, not here.

## Page sweep

13 pages × 7 widths (360, 390, 430, 768, 1024, 1440, 1920) × 2 themes = 182 loads: no sideways scroll, no script errors, no missing files,
no control under 24 px. Internal links: 23,893 checked, none broken (2 flagged were folder addresses used by a script, not links).

## Accessibility

axe (WCAG 2.2 AA and best practice) on the same 13 pages at 360 and 1440 px, both themes: 2 findings before, 0 after.

## Performance (laboratory, Lighthouse 12 mobile, final build; not real-user data)

| Tool | Score before → after | Main content | Layout shift | Slowest tap* |
|---|---|---|---|---|
| Rent | 99 → 98 | 2.0 → 2.3 s | 0.001 | 120 ms |
| Cost Rental | 97 → 96 | 2.4 → 2.5 s | 0.011 → 0 | 56 ms |
| Free Parking | 89–96, before and after | 2.4–3.6 s, before and after | 0 (see below) | 112 ms |
| Employment permits | 96 → 96 | 2.6 → 2.6 s | 0.001 | 48 ms |
| India–EU trade | 96 → 95 | 2.6 → 2.6 s | 0.008 | 104 ms |

*Measured separately on a processor slowed four times, with other tests running, so on the high side. Differences of a point or 0.3 s are
normal between runs. Layout shift on /free-parking/dublin/ at 1440 px: 0.26 → 0.03.
**Free Parking's loading speed did not change.** Its result jumps between two values from run to run (90 or 96), on the old build and the new one,
depending on whether the 190 KB car park file starts loading just before or just after the text appears. In the browser itself the text
appeared after about 0.17 s both times, on a fast local connection.
Target 2.5 s is missed by 0.1 s on employment permits and trade, and in Free Parking's slower runs.

## Not tested

- Real phones, Safari, Firefox, VoiceOver, TalkBack, and real people.
- The street map's pictures: OpenStreetMap can't be reached from the test machine. Markers, consent and the "not loading" message were tested.
- Location with a real GPS.
- Real-user speed data (none is available here).
