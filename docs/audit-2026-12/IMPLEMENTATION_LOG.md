# What changed, 24 December 2026

Dependencies added: none. Removed: none. No address, title or structured data changed. No data file changed.

| File | Change |
|---|---|
| `_includes/more-tools.html` (new) | "More free tools": the other four, at the end of each tool's main page |
| `rent/index.html`, `cost-rental/index.html`, `free-parking/index.html`, `employment-permits/index.html`, `_includes/trade/page.html` | Include it |
| `assets/rent.js` | Search understands "D8", "D08", "D6W", and suggests places one or two letters away when nothing matches |
| `rent/index.html` | Empty corner cell of a table is no longer a heading |
| `cost-rental/index.html`, `assets/cost-rental.js` | Main button follows whether anything is open, in the page's code and live in the browser |
| `ireland-guides/index.md` | Counts open schemes by the same rule as /cost-rental/ (closing moment included) |
| `search.json` | Cost Rental entries show the closing date, not a status that can go stale |
| `assets/islands/parkingmap.js` | Places to start from; map beside the list on wide screens; filters drawn before the data; focus goes to the first result, so a phone's keyboard doesn't cover it |
| `_includes/trade/page.html` | Partner Finder first in the section bar, as a button |
| `assets/site.css` | Darker amber text in light mode (`--dg-warn` #B45309 → #A84D08); Cost Rental uses the site's width; fading edge on section bars; room kept for the parking finder; more-tools styles |
| `scripts/products_test.js` (new) | Browser test of the five together, and of Cost Rental |
| `scripts/rent_test.js` | Waits for the address to update; checks the new search |

## Decisions

- **Map-first parking, with consent kept.** The brief asked for map first. Loading it unasked would send every visitor's internet address
  to OpenStreetMap, against the privacy page. So on wide screens the map's place is open beside the results from the first search, with
  one button to load it; on phones, "Map" sits beside "List". Once someone agrees, their browser remembers.
- **India–EU trade is not on the Ireland Guides page.** It isn't about living in Ireland. It is linked from Work and from every tool.
- **No new token layer.** The existing tokens already cover colour, type, spacing, focus and dark mode, and a deploy check guards them.
- **Nothing was redesigned for its own sake.** All five pages were a day old.

## Outstanding

Issues 16 to 20 in MASTER_UX_AUDIT.md, and the checks that need a person (FINAL_PRODUCT_READINESS.md).
