# Mobile UX audit of malavnaik.com, 24 December 2026

Tested on the live site, version `5b043f3`. Nothing on the site was changed during the audit.

**Since then:** M1 to M5 and M17 are fixed in Release 1 (see the plan). The findings and scores below describe the site before it.

- Scores: [MOBILE_UX_SCORECARD.md](MOBILE_UX_SCORECARD.md)
- What to fix, in order: [MOBILE_UX_PRIORITY_PLAN.md](MOBILE_UX_PRIORITY_PLAN.md)
- Every test and its limits: [MOBILE_UX_TEST_RESULTS.md](MOBILE_UX_TEST_RESULTS.md)
- Pictures: [MOBILE_UX_SCREENSHOTS/](MOBILE_UX_SCREENSHOTS/)

## Verdict

**73 out of 100: a well-built, fast mobile site that is not yet an exceptional mobile product.**

The engineering is strong. The layout fits a 320 px screen on all 489 pages, there are no script errors, and pages load fast in the lab.
The weak part is how people find and use things. The menu doesn't mention the five products, one product hides its search box below
the first screen, and several answers appear where the person can't see them.

No P0 (critical failure) was found. There are six P1 issues.

"Top 1%" is not supported. The lab speed is excellent, but there is no real-visitor data, no test on a real phone, and no test with real people.

## How to read the findings

- **Defect:** seen and repeatable in the test browser.
- **Recommendation:** it works, but I would design it differently.
- **Unverified:** plausible, but it can't be proven from here.
- Severity: P0 critical, P1 high impact, P2 moderate, P3 polish.
- "Visible area" of 390 × 664 is an iPhone screen (390 × 844) with Safari's bars showing. A 500 px height stands in for an open keyboard.

## P1: high impact

### M1. The menu doesn't list the five products (defect)
- **Where:** every English page, header menu, opened at 320 and 390 px (the same menu button is used at 768 px).
- **Seen:** the menu has Work, Labs, Writing, Ireland Guides, About, Résumé and Search. No product is named. The Gujarati menu does have a "Tools" link,
  so the English menu is the weaker one. India–EU Trade is also missing from the Ireland Guides page, so from the menu there is no obvious route to it.
- **Why it hurts:** a visitor on one product can't tell the other four exist. The links between products sit at the bottom of long pages (about 8 to 12 screens down).
- **Fix:** put the five products first in the menu under "Free tools", then the site pages.
- **Benefit:** any product is two taps from any page.
- **Evidence:** `menu-open-no-products.jpg`, `menu-gujarati.jpg`.

### M2. Employment Permits: the search box is below the first screen (defect)
- **Where:** `/employment-permits/`, "Look up an employer".
- **Seen:** the box starts at 674 px on a 390 px wide phone, but only about 664 px are visible in Safari. At 320 × 720 it starts at 745 px, also out of view.
  At 360 × 800 it starts at 720 px. An introduction, a source note and a five-line warning come first.
- **Why it hurts:** the page's main job is invisible on arrival.
- **Fix:** place the box right under the heading and one line of text. Shorten the warning to its first sentence, with the rest under the results.
- **Benefit:** people can search without scrolling.
- **Evidence:** `permits-iphone-search-below-screen.jpg`.

### M3. Larger text breaks Rent, Free Parking and the header (defect, WCAG 1.4.4)
- **Where:** `/rent/`, `/free-parking/`, `/free-parking/dublin/`, and the header on every page.
- **Seen, with text enlarged:**
  - Rent: "County, town or area" and "Browse by county" print over each other from 115% at 320 px, and by 150% at 390 px.
  - Free Parking: the List and Map buttons run past the right edge, and the page scrolls sideways, from 115% at 320 px and by 150% at 390 px. At 200% both buttons are off the screen.
  - Header: "Malav Naik" is cut to "Ma" at 200%.
- **Why it hurts:** people who need larger text lose a label and a control. WCAG AA asks for 200% without loss.
- **Fix:** let the Rent label and link stack, let the parking row wrap, and let the name shrink or hide in full instead of being cut.
- **Benefit:** the site works for people with low vision, and the AA claim becomes defensible.
- **Evidence:** `rent-text-150-label-overlap.jpg`, `parking-text-200-map-button-off-screen.jpg`, `parking-320-text-130.jpg`, `home-text-200-name-cut.jpg`.
- **Correction, added while building Release 1:** the first version of this report said only these places failed. The home page, Permits, Cost Rental and India–EU Trade
  could also scroll sideways with larger text (Permits and Cost Rental from 130%). The first measurement missed it, because a phone browser zooms out to fit a page that is too wide.
- **Limit:** text was enlarged through the page's base size. Each phone enlarges text in its own way, so the exact point where it breaks can differ.

### M4. Rent: calculator answers appear out of sight (defect)
- **Where:** `/rent/`, "Can you afford it?" and "Where is the average within your budget?".
- **Seen:** after typing a salary, the answer starts at 842 px on an 844 px screen. With a keyboard-sized 500 px area it starts at 670 px. The budget count starts at 660 px
  and its list at 761 px, again out of 500. Nothing on screen says an answer has appeared.
- **Why it hurts:** the person types, sees no change, and may think it is broken.
- **Fix:** show a one-line answer directly under the box, for example "€2,249 is 80% of your pay", and keep the detail where it is.
- **Benefit:** instant feedback in the two most personal parts of the tool.
- **Evidence:** `rent-pay-answer-hidden-keyboard-size.jpg`.

### M5. India–EU Trade: nine expandable rows look like plain headings (defect)
- **Where:** `/india-eu-trade/`: "All 8 steps", "The deal in 30 seconds", the five Resources groups, "Where official figures differ" and "What has changed on this guide".
- **Seen:** these open when tapped but show no plus sign or arrow. Other rows on the same page do have a plus.
- **Why it hurts:** the 30-second summary, the best thing for a hurried visitor, and all 33 resources look like empty headings.
- **Fix:** use the page's existing plus sign on all nine. A few lines of styling.
- **Benefit:** hidden content becomes findable.
- **Evidence:** `trade-accordions-without-sign.jpg`.

### M6. Free Parking: results can't be told apart (defect in presentation, caused by thin data)
- **Where:** `/free-parking/`, results list.
- **Seen:** a search for Tramore shows ten results: six are called "Car park near Tramore" and two "Car park near Tramore Strand". Ten towns were tried and all ten had repeated names.
  In the data, 2,122 of 2,471 no-charge car parks have no name of their own.
- **Why it hurts:** choosing a car park is the whole task. The map that would tell them apart sits behind two more taps (Map, then Load the map).
- **Fix:** add what the site can work out itself: direction from the searched place ("north-east of Tramore, 850 m"), and the number of spaces where recorded.
- **Benefit:** people can choose from the list.
- **Evidence:** `parking-same-names.jpg`, `parking-map-asks-first.jpg`.

## P2: moderate

| # | Page and size | Seen | Why it matters | Fix | Type |
|---|---|---|---|---|---|
| M7 | `/`, 390 × 844 | 18.3 screens long (23.4 at 320 px). The five tools start 2.6 screens down; the top button leads to work, and the tools have only a link inside a sentence | Visitors who came for a tool must read or scroll | Give the tools their own button at the top. Shorten the three project stories, which have their own pages | Recommendation |
| M8 | `/cost-rental/`, 390 × 844 | With nothing open, the page says so four times. The one useful item, An tSruill opening 19 January, starts at 934 px, below a "Filter homes" button for a single home | The useful fact is pushed off screen by repetition | When nothing is open, show the next opening first, and one "nothing open" line. Hide the filter for one home | Recommendation |
| M9 | `/india-eu-trade/` and its four direction pages | 13.5 screens, and about 18 for each direction page. About 16% of the text is smaller than 14 px, against 1 to 2% on Rent, Cost Rental and Free Parking | Tiring to read, hard to scan | Raise the small labels and source notes to 14 px. Fold the sections most people skip | Recommendation |
| M10 | `/india-eu-trade/#finder` | After each step the focus drops to the page itself, not the next question. The result count is announced; the new question isn't | Screen reader users may not know that the step changed | Move focus to the new question, as the eligibility checker already does | Defect |
| M11 | `/employment-permits/`, `/india-eu-trade/` | Two fixed bars take 115 to 119 px: 14% of an 844 px screen, 18% with Safari's bars, 23% with a keyboard open. Only 4 of the 9 Permits sections are in view in the bar | Less room for content, and five sections are hidden | Hide the site header while scrolling down on these pages, or shorten the section list | Recommendation |
| M12 | `/free-parking/` search | No suggestions of the site's own. It relies on the browser's built-in list, which behaves differently on each phone. Rent has a proper list. Eircodes don't work, and the page says so | Two products, two search habits | Reuse Rent's search list | Defect in consistency |
| M13 | `/cost-rental/` "Get alerts" | Leads to two landlords' own alerts and an RSS feed, which needs a separate app | The button promises more than it gives | Rename it "Ways to hear first" | Recommendation |
| M14 | `/gu/`, `/hi/` | Rent works fully in both languages. The other four have a summary page and then an English tool. Pages with no translation go to Google Translate | The journey switches to English halfway. The pages do say so | Translate Free Parking next, then the rest | Known gap |
| M15 | `/cost-rental/eligibility/` | From question 2, the phone's Back button leaves the checker instead of going to question 1. The answers are kept if you return | People expect Back to go back one question | Give each question its own step in the browser history | Defect |
| M16 | `/rent-tax-credit/`, `/living-in-ireland/stamp-1/`, `/stamp-4/`, `/projects/irish-rents/`, `/projects/india-eu-trade/` | A few controls are 16 to 21 px high with too little room around them | Easy to mis-tap. Possible failures of the WCAG 24 px rule, by my own measurement; confirm by hand | More height or spacing | Probable defect |
| M17 | Header, 390 px | With WCAG's wider text spacing, the name is cut to "Malav Na" (WCAG 1.4.12) | Same root cause as M3 | Fixed together with M3 | Defect |

## P3: polish

- Header buttons are 40 px high and footer links 32 px. Both pass WCAG AA (24 px), but miss the 44 px target you set.
- "Show the 25 with the most permits" and the "Show all" buttons are 36 px high.
- The open menu doesn't close when you tap outside it, and the page scrolls behind it.
- At 768 px the site uses the phone menu although there is room for links, and Free Parking leaves an empty gap of about 130 px (`parking-768-gap.jpg`).
- On the home page the theme button takes 216 to 264 ms on a slowed processor, just over the 200 ms target. Every tool stayed at 136 ms or less.
- On the parking map a one-finger swipe moves the map, not the page. The map is about 354 px high, so there is room to scroll beside it, but it can catch people.
- "Show rent" isn't needed: the figure already changes when you pick a place or bedrooms. The button only scrolls.
- In Rent's "Which averages are these?" table, the row titles sit at the bottom of tall rows, away from the text they name.

## The five products

**Rent Reality Check, 79.** The best mobile product here. Place, bedrooms and price fit in the first screen. The place list is large, forgiving ("D04" finds Dublin 4) and
keeps clear of the keyboard. The comparison, chart and county table fit at 320 px without sideways scrolling. Source notes are honest and close to the numbers.
Held back by M3, M4 and length (11.8 screens).

**Cost Rental Ireland, 75.** The eligibility checker is the best-designed flow on the site: one question at a time, clear errors, correct number keyboard, focus moved properly, and a result
that says "This isn't approval". The listing page is weaker when nothing is open (M8). Filters were tested with one current home, so a busy list is unproven today.

**Employment Permits Ireland, 70.** Employer search is fast, forgives typos and explains an empty result. Tables were rebuilt for phones and fit at 320 px. But the search starts off screen (M2).
Your brief asks about SOC codes, occupations, salaries and occupation pages: **the product has none of them**. The official files don't include permit types, jobs or salaries, and the page says so.
Many visitors will come for exactly that, so the gap is about the product, not the layout.

**Free Parking in Ireland, 68.** The best first screen of the five: search, location and starting towns at once. Refused location and unknown places are explained well. Directions are one tap away.
Held back by M6, M3 and M12, and by the map needing two taps. Map pictures couldn't be checked from here because the network blocks them.

**India–EU Trade, 66.** The Partner Finder is good: three taps, big targets, clear progress. The sector list is a sound mobile replacement for a wide table.
It is the densest product, with the smallest text, hidden rows (M5) and no route from the menu (M1). There is no country choice; the page compares India with the EU as a whole.

**Weaker on phones than on desktop?** Free Parking and India–EU Trade: a list of same-named places needs the map beside it, and the trade guide needs width.
This is a judgement from the phone layouts; desktop was not re-tested in this audit.

## Other pages

- **Home, first five seconds:** who you are and what you do is clear, and "See selected work" and "Résumé" are both visible. Good for recruiters. The tools are easy to miss (M7).
- **About, Contact, Résumé, Work, project pages:** clean and readable. Contact is short and direct.
- **Gujarati and Hindi:** both are live, not planned. Letters render properly, nothing overflows at 320 px, and changing language on Rent keeps the chosen place and bedrooms.
- **Dark theme:** readable, remembered between pages, and no contrast errors found by the automatic check.
- **Reduced motion:** nothing keeps moving when a visitor asks for less motion.

## Compared with good public-interest products

The benchmark pages themselves are blocked from this environment, so these points come from search summaries of the sources, not from testing competitors.

| Area | What good looks like | This site |
|---|---|---|
| Navigation | Nielsen Norman Group reports that hidden menus make content [harder to discover](https://www.nngroup.com/articles/hamburger-menus/) | Hidden menu, and it leaves out the products |
| Forms | GOV.UK recommends [one question per page](https://design-system.service.gov.uk/patterns/question-pages) | The eligibility checker does this well, except for Back (M15) |
| Search | GOV.UK built and tested its [own suggestion list](https://designnotes.blog.gov.uk/2017/04/20/were-building-an-autocomplete) for accessibility | Rent is close to this standard; Free Parking isn't |
| Expandable rows | Research favours a [visible arrow or plus](https://www.nngroup.com/articles/accordion-icons/), used the same way everywhere | Consistent, except the nine rows in M5 |
| Results | Parking apps such as Parkopedia show the [list and map together](https://www.parksy.com/blog/parkopedia-global-parking-review) | List or map, with a privacy step first |
| Larger text | W3C treats [cut or covered text at 200%](https://www.w3.org/WAI/WCAG21/Techniques/failures/F69) as a failure | Failed on several pages (M3) |

**Where this site can win:** naming the source and date beside every number, and saying what is not known. Protect it, but keep it shorter on phones.

## Your seven questions

1. **Is it genuinely mobile-first?** Partly. The layouts are. The order of content isn't always: Permits puts its warning before its search, and the menu leaves out the products.
2. **Is it comparable to excellent modern products?** On speed and layout, yes, in lab tests. On finding things, feedback and larger text, not yet.
3. **Which five issues do the most damage?** M1 (menu), M2 (Permits search), M4 (hidden Rent answers), M6 (same-named car parks), M5 (rows that don't look tappable).
4. **Which improvements help most?** The menu first: it helps every visitor on every English page. Then the Permits search and the Rent answers.
5. **Are any products much weaker on mobile?** Free Parking and India–EU Trade, for the reasons above.
6. **What must be fixed before calling it production-ready?** Nothing stops people using it today. Before claiming high quality: M1 to M5, and one check on a real iPhone and a real Android phone. M6 follows soon after.
7. **What turns good into exceptional?** Watching five people use it on their own phones, real-visitor speed data, a VoiceOver and TalkBack pass, shorter pages, and answers that always appear where the thumb is.

## Brutally honest assessment

This site was built by someone who checks things, and it shows. It rarely breaks. But it is written for a reader, and phone visitors are not readers: they want one answer, fast.
The pages explain, qualify and cite before and after nearly every answer, so the home page runs to 18 screens and a trade guide to 18. The care that makes the data trustworthy also makes the products slow to use.

You call these five flagship products, yet the English menu doesn't mention them. That one fact says more about the site's priorities than any score here.
The remaining problems are smaller, cheaper to fix than what has already been built, and mostly about what to put first.
