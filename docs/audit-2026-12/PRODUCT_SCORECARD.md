# Scorecard, 24 December 2026 (after the fixes)

One reviewer's judgement, from tests and screenshots, not from users. 10 = nothing I would change; 7 = good, with known gaps.
No score above 9: nobody has yet watched real people use these tools, and no screen reader was used.

| | Rent | Cost Rental | Parking | Permits | Trade |
|---|---|---|---|---|---|
| Visual design | 8 | 7 | 7 | 9 | 8 |
| Usability | 8 | 8 | 7 | 8 | 7 |
| Information architecture | 8 | 7 | 7 | 8 | 6 |
| Interaction design | 8 | 8 | 7 | 8 | 8 |
| Mobile experience | 8 | 8 | 7 | 7 | 7 |
| Accessibility | 8 | 8 | 8 | 8 | 8 |
| Performance | 9 | 8 | 7 | 8 | 8 |
| Trust and transparency | 9 | 9 | 8 | 9 | 9 |
| **Average** | **8.3** | **7.9** | **7.3** | **8.1** | **7.6** |

## Evidence

- **Accessibility, 8 for all:** axe finds nothing on 13 pages in both themes at 360 and 1440 px, and Lighthouse gives 100, but automatic
  checks catch only part of the problems, and VoiceOver and TalkBack are untested.
- **Performance:** Lighthouse mobile 98 for rent, 95 or 96 for the others, 90 in Free Parking's slower runs; main content 2.3 to 2.6 s, 3.4 s in those runs; slowest tap 48 to 120 ms. Lab figures.
- **Rent:** first screen answers the question; saved links reproduce the view; typos and "D8" now work. Loses points for length.
- **Cost Rental:** counts agree at every moment tested. With nothing open the page still repeats "0" (visual 7, architecture 7).
- **Parking:** typo suggestions, location failures explained, map consent. Many entries share a name ("Car park near Balscadden Beach" three
  times), which makes choosing hard (usability 7). Trust 8: the wording is honest, the underlying data is thin.
- **Permits:** strongest page visually; the history-is-not-a-vacancy message is in the right place. On phones the yearly numbers need a tap (7).
- **Trade:** Partner Finder is now always in view, but the page asks a lot of reading before a first-time visitor knows where to go (6).

## Before the fixes

Parking performance was 6 (the Dublin page jumped by 0.26), parking usability 6, Cost Rental usability 7,
trade mobile 6, rent interaction 7.
