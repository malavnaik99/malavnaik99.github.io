# Test report, 24 December 2026

Run on a local copy built with the same steps as the live deploy, in Chromium.

**After publishing (main `05eec2e`, 24 December 2026, 14:10 UTC):** all eight browser tests passed on the live site. Site health opened issue #115: the Gujarati and
Hindi home page titles didn't end in "| Malav Naik". Fixed, and the check before each deploy now covers it. Speed was not measured again on the live site.

| Check | Result |
|---|---|
| Production build with every deploy check | Passed |
| New deploy checks (translations, built language pages) | Passed. Also tested with two translations marked as checked: language links, sitemap and notice switch correctly |
| `theme_test.js`, `rent_test.js`, `permits_test.js`, `parking_finder_test.js`, `trade_finder_browser_test.js` | Passed before and after. `theme_test.js` had the old colours written in it and was updated |
| `products_test.js` | Passed. Also on a build dated 8 December with 11 Cost Rental schemes open (31 moments) |
| `lang_test.js` (new): 12 pages, 10 widths, both themes, menu by mouse, keyboard and without JavaScript | Passed |
| All 490 pages in both themes, 3,500 page views at 320 to 1920 px | No script errors, missing files or wrapped headers. One finding: see below |
| Internal links and files, 21,432 | None broken (one flagged address is a folder used by a script) |
| axe accessibility (WCAG 2.2 AA and best practice): 42 pages, two sizes, both themes, 168 scans | 0 problems (before the fix: 47 link names on one page) |
| Page titles, canonical addresses, one h1, share pictures | None missing. Home and About share a title on purpose |
| Secrets in the project files, unsafe new-tab links | None found |
| Style split: 13 pages, three widths, both themes, compared with the old build before the recolour | Same, apart from pictures caught while loading, which also differ between two views of the old build |

## Speed (Lighthouse 12, phone, laboratory)

| Page | Score before → after | Main content before → after |
|---|---|---|
| Home | 95–96 → 97 | 2.5–2.6 → 2.3 s |
| Rent | 98 → 98 | 2.3 → 2.2 s (one of three runs: 94, 2.9 s) |
| Cost Rental | 96 → 98 | 2.5 → 2.3 s |
| Employment permits | 96 → 96–97 | 2.6 → 2.4 s |
| Free Parking | 96–97 → 98 | 2.4–2.5 → 2.2 s |
| India–EU trade | 95–96 → 96 | 2.6 → 2.5 s |
| Work | 97 → 98 | 2.4 → 2.3 s |
| `/gu/` | new: 97 | 2.4 s |
| `/hi/cost-rental/` | new: 90 | **2.9 s**, on a device with no Hindi font of its own |

Accessibility, best practices and SEO: 100 on every English page. The translated pages scored 69 for SEO only because they were hidden from Google until checked; Malav checked all twelve on 24 December 2026.
Layout shift is 0.09 or less everywhere. INP can't be measured in a laboratory; blocking time was 23 ms or less.

## Failures seen and what they were

- A deploy check stopped on the Cost Rental counts after one of these changes. Fixed.
- `products_test.js` failed once because a message arrived after its 5-second limit while three tests ran together. It passes alone; the limit is now 15 seconds.
- `/rent/` is 132 px too wide for under half a second while a window is being widened to 1024 px, until the chart redraws. The old build does the same.

## Not tested

- Google Translate's real copy of the site (blocked here). Its menu was tested on a simulated copy.
- Real phones, Safari, Firefox, VoiceOver, TalkBack, real people, real visitors' speed.
- Outside links (the weekly Site health job checks them) and OpenStreetMap's pictures (blocked here).
