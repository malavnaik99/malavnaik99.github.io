# What to fix, in order

**Status, 24 December 2026: Release 1 is built and tested on the working branch, waiting for Malav's word to publish. Releases 2 and 3 have not been started.** "Size" is relative: Small is a contained change to one part, Medium touches several parts, Large is a project of its own.
The numbers (M1 and so on) refer to [MOBILE_UX_AUDIT.md](MOBILE_UX_AUDIT.md).

## Release 1: findable and readable (recommended first)

| Order | Fix | Severity | Impact | Size |
|---|---|---|---|---|
| 1 | M1. Put the five products in the English menu, and India–EU Trade on Ireland Guides | P1 | Very high: every English page | Small |
| 2 | M2. Move the Permits search to the top | P1 | High | Small |
| 3 | M4. Show Rent's answers right under the box | P1 | High | Small |
| 4 | M5. Add the plus sign to nine trade rows | P1 | High for that page | Small |
| 5 | M3 and M17. Make Rent, Free Parking and the header work with larger text | P1 | High for people who need it | Small |

**Done when:** all five products are in the menu; the Permits box is fully visible at 390 × 664 and 320 × 720; both Rent answers show at 390 × 500;
nothing overlaps, is cut or scrolls sideways at 200% text at 320 and 390 px.

**Result on the preview:** every condition above is met, in all three languages where they apply. All seven of the site's browser tests pass, and so does every page at 320 px.
`scripts/theme_test.js` now also checks the five products in the menu and eight pages with text at 200%.

## Release 2: easier choices

| Order | Fix | Severity | Impact | Size |
|---|---|---|---|---|
| 6 | M6. Tell car parks apart by direction and spaces | P1 | High | Medium |
| 7 | M8 and M13. Cost Rental: next opening first, honest button name | P2 | Medium | Small |
| 8 | M12. Use Rent's search list on Free Parking | P2 | Medium | Medium |
| 9 | M15. Make Back go to the previous question | P2 | Medium | Small |
| 10 | M10. Move focus to the next question in the Partner Finder | P2 | High for screen reader users | Small |
| 11 | M16. Enlarge the few very small links and controls | P2 | Medium | Small |

## Release 3: shorter and lighter

| Order | Fix | Severity | Impact | Size |
|---|---|---|---|---|
| 12 | M7. Tools button at the top of the home page, shorter project stories | P2 | High | Medium |
| 13 | M9. Trade: 14 px minimum text, fold rarely used sections | P2 | Medium | Medium |
| 14 | M11. Free up the space taken by the two fixed bars | P2 | Medium | Medium |
| 15 | P3 polish list | P3 | Low | Small |
| 16 | M14. Translate the next tool (Free Parking) | P2 | High for those readers | Large |

## What only you can do

1. **Try Release 1 on a real iPhone and a real Android phone.** The tests here used one browser engine, not Safari.
2. **Watch five people do one task each**, without helping: find the rent in their area, a car park, an employer, a Cost Rental answer, a trade partner. This will teach more than another audit.
3. **Look up the real-visitor speed.** In Google Search Console, open "Core Web Vitals". With little traffic it may say there isn't enough data.

## What I would not do

- Add a bottom tab bar, animations or an app-like shell. The menu fix solves the problem with far less to maintain.
- Shrink text to make things fit.
- Remove the source notes. Shorten them or move them below the answer.
- Spend more on speed. It is already the strongest area.
