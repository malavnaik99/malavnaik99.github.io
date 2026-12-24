# Mobile test results and limits, 24 December 2026

Live site, version `5b043f3`. Chromium with phone settings (touch, phone browser identity, double-density screen), driven by Playwright.

## Coverage

| Test | Result |
|---|---|
| 50 pages × 6 sizes (320×720, 360×800, 375×812, 390×844, 430×932, 768×1024) | 300 page views, all loaded, no script errors, no sideways scrolling |
| Every sitemap page at 320 px | 489 of 489 load, fit the width and have one main heading |
| axe accessibility rules, 50 pages at 320 and 390 px, light theme | No violations. The checker was proven by planting a fault, which it caught |
| axe again, 10 pages, light and dark, with expandable rows open | No violations. Some contrast checks were inconclusive, mostly on Permits and India–EU Trade |
| Larger text, 10 pages at 200%; Rent and Free Parking also at 115, 130 and 150% | **Fails:** see M3, which includes a correction |
| WCAG text spacing, 10 pages | **Fails:** the name in the header is cut at 390 px (M17). No other loss found |
| Reduced motion, 10 pages | No endless animations |
| Text boxes smaller than 16 px (these make iPhones zoom in) | None found |

## Interactions tested

| Area | Works | Problem |
|---|---|---|
| Menu | Opens, closes, Escape returns focus, 44 px rows, search inside | No products (M1); an outside tap doesn't close it |
| Language | 44 px rows; Rent keeps place and bedrooms | Four tools still in English (M14) |
| Theme | Switches, remembered on the next page, scroll position kept | Slightly slow on the home page |
| Back button | Home page returns to the same scroll position | Leaves the eligibility checker (M15) |
| Rent | Place search, bedrooms, wrong place, wrong salary, comparison, budget, chart tap | Answers out of view (M4) |
| Cost Rental | Filters, closed schemes, all six questions, empty answer, result | Repeated empty message (M8) |
| Permits | Search, no match, typo, top 25, section links, show all | Search below the first screen (M2) |
| Free Parking | Search, empty search, unknown place, refused location, details, directions links, Sunset, map | Same names (M6) |
| India–EU Trade | Partner Finder start to finish, sector rows, direction switch | Focus lost (M10), rows with no sign (M5) |

## Where the main control sits (390 × 664, iPhone with Safari's bars)

| Page | Control | Position from top | In view |
|---|---|---|---|
| Home | First button | 500 to 548 px | Yes |
| Rent | Place box / price | 314 to 362 / 554 to 613 px | Yes |
| Free Parking | Search | 199 to 248 px | Yes |
| India–EU Trade | First button | 459 to 507 px | Yes |
| Employment Permits | Search | 674 to 732 px | **No** |
| Cost Rental | First home | 934 px | **No** (the text above names it) |

## Page length, in screens

| Page | 320 | 360 | 375 | 390 | 430 | 768 |
|---|---|---|---|---|---|---|
| Home | 23.4 | 19.9 | 19.4 | 18.3 | 15.7 | 12.4 |
| Rent | 15.5 | 13.0 | 12.4 | 11.8 | 10.4 | 7.9 |
| Cost Rental | 12.7 | 10.4 | 10.0 | 9.3 | 7.9 | 5.5 |
| Permits | 17.3 | 14.8 | 14.5 | 13.7 | 11.9 | 9.3 |
| Free Parking | 13.4 | 10.6 | 10.2 | 9.4 | 7.9 | 5.1 |
| India–EU Trade | 18.1 | 14.8 | 14.3 | 13.5 | 11.6 | 10.9 |

## Speed: laboratory results only

Lighthouse, simulated slow 4G and a processor slowed four times, three runs per page, middle value shown.

| Page | Score | LCP (main content) | Blocking time | CLS (jumping) | Download |
|---|---|---|---|---|---|
| Home | 99 | 1.68 s | 0 ms | 0 | 174 KB |
| Rent | 99 | 1.56 s | 11 ms | 0 | 365 KB |
| Cost Rental | 100 | 1.53 s | 15 ms | 0 | 198 KB |
| Permits | 99 | 1.69 s | 0 ms | 0 | 185 KB |
| Free Parking | 100 | 1.53 s | 14 ms | 0 | 389 KB |
| India–EU Trade | 99 | 1.70 s | 0 ms | 0 | 204 KB |
| Rent in Hindi | 99 | 1.69 s | 12 ms | 0 | 512 KB |

Targets: LCP 2.5 s or less, CLS 0.1 or less. All pass in the lab. The highest CLS in any run was 0.01.

**Response to taps** (a lab stand-in for INP; target 200 ms). Processor slowed four times, two runs, slowest tap:
Cost Rental 56 ms, Rent 96 ms, Free Parking 96 ms, Permits 136 ms, India–EU Trade 136 ms.
Home page theme button: 216 to 264 ms over four taps, with 232 and 352 ms in two earlier runs.

**Real visitors:** no field data was available, so nothing here says how the site performs for them.
Outside scripts (visitor counters and the launch badge) were blocked in the speed tests, so real pages load slightly more. The browser used a fast connection with simulated slowness.

## Not tested, and why

- **Safari, real iPhones and real Android phones.** Only Chromium was available. Real keyboards were imitated by a shorter screen.
- **VoiceOver and TalkBack.** Automatic checks find only part of the accessibility problems.
- **Real people.** All judgements are one reviewer's.
- **Map pictures** (OpenStreetMap), Google Translate pages and other outside sites are blocked from here. Map controls and markers were tested without the pictures.
- **Shared location.** Only the refused case was tested.
- **Cost Rental with several homes open.** Only one was listed today.
- **Labs demos and the BREAK RSA game.** Labs was only checked for layout; the game was only checked for loading and width.
- **Competitors' sites.** Not opened; see the note in the audit.

## Repeat the key checks by hand

1. **Menu:** open any English page on a phone, tap Menu, and look for the five products.
2. **Permits:** open `/employment-permits/` on an iPhone and don't scroll. Is the search box visible?
3. **Rent:** go to "Can you afford it?", type 2800, and see whether an answer appears without scrolling.
4. **Trade:** find "The deal in 30 seconds" and ask someone whether it looks tappable.
5. **Parking:** search Tramore and read the names.
