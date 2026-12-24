# malavnaik.com design system

One set of settings (CSS variables) at the top of `assets/site.css`. New CSS uses them, never typed-in colours or sizes.
Concept: premium editorial + modern engineering (serif headlines, square edges, hairline rules), in a restrained
Irish-inspired palette since 24 December 2026: emerald, neutral white and orange. No flags, shamrocks or patterns.

## The three rules of the palette

1. **Neutral first.** Page, cards and text are near-white and near-black. Most of any screen has no colour.
2. **Emerald acts.** Links, buttons, chosen options, "good" marks in charts. The dark forest band is for the footer and one or two sections a page.
3. **Orange points.** "You are here" (the line under the current menu item) and "look at this" (the mistakes in the home page chart, a
   translation that isn't checked). It is never a button and never decoration. India is orange on the trade guide, the EU is emerald.

## Colours (change with the theme)

| Role | Variable | Light | Dark |
|---|---|---|---|
| Page background | `--bg` | `#F7F8F5` | `#0F1613` |
| Second background (bands, panels) | `--paper2` | `#EEF1EB` | `#141D19` |
| Surface (cards) | `--card` | `#FFFFFF` | `#18221D` |
| Raised surface | `--card-2` | `#FBFCFA` | `#1F2B25` |
| Main text | `--text` | `#111815` (17:1) | `#F0F3EE` (16:1) |
| Secondary text | `--sub` | `#34403A` | `#C6CFC8` |
| Faint text, metadata | `--muted` | `#55625B` (6:1) | `#9FABA3` (7.7:1) |
| Hairlines / stronger border | `--line` / `--line-strong` | `#D5DBD3` / `#8B998F` | `#2C3832` / `#5A6B62` |
| **Accent** (links, buttons, focus) | `--accent` | `#087A50` (5:1) | `#4CC38F` (8.3:1) |
| Accent on hover | `--accent-hover` | `#064E3B` | `#7FDDB3` |
| Text on accent | `--on-accent` | `#FFFFFF` (5.4:1) | `#07130E` |
| **Signal**: lines and marks | `--signal` | `#C8620A` (3.8:1) | `#F28C28` (7.5:1) |
| Signal: words | `--signal-text` | `#A34A06` (5.6:1) | `#F6A95B` |
| Success / warning / error | `--ok` `--warn` `--bad` | `#047857` `#A84D08` `#B91C1C` | `#34D399` `#FBBF24` `#F87171` |
| Forest band | `--band` | `#073B2E` | `#0A2A21` |

Same in both themes: `--brand` `#087A50`, `--brand-orange` `#F28C28`, and the band's own colours `--band-text #EEF3EE`, `--band-sub #C9D6CE`,
`--band-muted #A3B5AA`, `--band-line #2A5A4B`, `--band-accent #6FD6A9`, `--band-card #0D4838`.

**Why the brand orange isn't used as it is in light mode:** `#F28C28` on the light page is 2.3:1. Text needs 4.5 and marks need 3. So light mode uses a
deeper orange, and the full one appears in dark mode and on the forest band.

**Success is close to the brand emerald.** Status is therefore never shown by colour alone: every badge has a word, every chart mark a shape or label.

## Typography

| Use | Font | Size variable |
|---|---|---|
| Page title (h1) | Instrument Serif 400 | `--step-4` clamp(2.6rem, 6vw, 4.5rem) |
| Section heading (h2) | Instrument Serif 400 | `--step-3` clamp(1.9rem, 3.6vw, 2.75rem) |
| Sub-heading (h3), post h2 | Instrument Serif 400 | `--step-2` 1.55rem |
| Lead text | Inter | `--step-1` 1.25rem |
| Body | Inter 400, line-height 1.65 | `--step-0` 17px (posts 18px) |
| Navigation, small UI | Inter 500 | `--step--1` 0.875rem |
| Labels, kickers, metadata | JetBrains Mono 500, caps, +0.08em | `--step--2` 0.75rem |
| Code | JetBrains Mono | 0.85–0.88em |

Gujarati and Hindi pages use Noto Sans Gujarati and Noto Sans Devanagari with Inter for everything, headings included (600 weight, line height 1.4,
no capitals or letter spacing), because Instrument Serif has no such letters. English pages never download those fonts.

Two main families (serif display + Inter text) plus the mono for code and labels. All are self-hosted with
size-matched fallbacks so text doesn't jump while fonts load.

## Spacing and layout

`--space-1`…`--space-9` = 4, 8, 12, 16, 24, 32, 48, 64, 96 px. `--section` = space between big sections
(72–120 px), `--gap` = grid gap (16–32 px). `--max` 1280 px page width, `--pad` side padding (20–64 px),
`--read` 680 px reading column, `--header-h` 68 px, `--tap` 44 px minimum touch target.

Screen widths (CSS can't hold these in variables, so use these numbers): **480** small phone, **640** phone,
**880** header folds into the Menu button below 881, **1100** laptop.

## Shape, motion, focus

`--radius: 0` (square corners are the house style), `--radius-round: 50%` (avatar, dots only).
`--dur: .15s` with `--ease`; motion is switched off for visitors who ask for reduced motion.
`--focus: 3px solid var(--accent)`, offset 3px, on every link, button and field.

## Shared components

| Component | Class | Look |
|---|---|---|
| Button | `.btn` | Outline in text colour, 48 px tall, fills on hover |
| Primary button | `.btn.btn-accent` | Solid accent |
| Small button | `.btn.small` | 36 px tall |
| Icon button | `.icon-btn` | 40 px square, hairline border |
| Link | `a` | Accent, 1 px underline, 2 px on hover |
| Tools in the phone menu | `.nav-tools` | English pages, below 881 px: the five tools first, the other pages under them in two columns. A menu taller than the screen scrolls inside itself |
| Menu item | `.site-nav a` | Secondary text; current page: text colour + 2 px signal underline (left bar on phones) |
| Card | `.card` / `--card` | Surface colour, hairline border, square |
| Badge / tag | `.tag`, `.chips li` | Mono, small, accent on tint / hairline |
| Divider | `hr` | 1 px `--line` |
| Form fields | `input`, `select` | Hairline border, focus ring |
| Label | `.label` | Mono caps kicker |
| Language menu | `.lang-menu` | Globe and language name, opens a list (`_includes/lang-menu.html`) |
| Tool list | `.tl` | The five tools: name, one line, one live figure (`_includes/tools-list.html`) |
| Section bar | `[data-spy]` | `site.js` marks the section on screen (permits, trade) |

## Home page (Phase 2)

Its own components, all prefixed `hm-` (listed in `HOME-PAGE.md`). `.hm-ink` turns any section into the forest band and
resets the colour variables inside it, so buttons and links work there unchanged.

## Case studies (Phase 3)

`layout: study`, classes prefixed `st-`, reusing `.hm-facts`, `.hm-flow` and `.hm-ink`. See `CASE-STUDY.md`.

## Work page (Phase 3)

Classes prefixed `wk-`: `.wk-main` (flagship: text and picture, one of them on the forest band), `.wk-rows` (supporting
projects, on `.hm-list`), `.wk-apps` (app tiles).

## Labs (Phase 3)

Classes prefixed `lb-`: `.lb` (one demo: question, `.lb-guide` with what to try and what to see, the demo box, the case-study
link) and `.lb-game` (the BREAK RSA band, on `.hm-labs`).

## Articles and Writing (Phase 3)

Classes prefixed `ps-`: `.ps-hero` (title, then the post's own photo and the author line), `.ps-main` (the text), `.ps-project`
(related project) and `.ps-start` (Start here, on /writing/). The contents list is `.st-toc` at the side on wide screens and
the folded `.toc` below 1000px.

## About (Phase 3)

Classes prefixed `ab-`: `.ab-hero`, `.ab-build` (what I can build, on `.hm-list`), `.ab-path` (career, newest first),
`.ab-rules` (how I work), `.ab-open` (the forest band) and `.ab-two` (education and profiles).

## Ireland Guides front page (Phase 3)

Classes prefixed `ig-`: `.ig` (one group, on `.hm-list` with a dated `.hm-figure`) and `.ig-how` (how the data is kept current).

## Rent (Dec 2026)

`body_class: rr-page` on /rent/ and its 382 place pages. The site's own colours since 24 December 2026, plus: `--tint` (sage panel), `--field`
(borders of inputs, 3:1), `--caution` / `--caution-bg` (amber, only for "this figure has a catch"), `--line-1` to `--line-3` (chart lines, checked for colour blindness). Serif headings at
28px and up, Inter below; figures in Inter with equal-width digits. Classes prefixed `rr-`: what all these pages share is at the end of
`assets/site.css`, the tool's own layout is in `assets/rent.css`, its page in `_includes/rent-tool.html` and its behaviour in `assets/rent.js`. The place pages are
written by `scripts/rent_build.py`; their top bar is `_includes/rent-bar.html`.

## Employment permits (Dec 2026)

`body_class: pm-page` on /employment-permits/, classes prefixed `pm-`, no colours of its own. `.pm-nav` is the section bar that stays under
the header; `.pm-search` is the one ink band (`.hm-ink`); `.pm-part` puts a part's finding and notes at the left (`.pm-say-so`) and its
figures at the right. In the year columns the months every year shares are solid and the rest of the year is pale, so a part year compares
fairly. In the tables the bar is now and the thin tick is the year before. On phones the bar runs along the row's lower edge (`--w`).
Every sentence with a figure is written from `_data/permits.json`, so nothing needs editing when new figures arrive.

## Free Parking (Dec 2026)

`body_class: pk-page` on /free-parking/ and /free-parking/dublin/. Layout: search, modes, filters, then the list; the map opens beside it
(5 parts list, 7 parts map) from 960px, and takes its place on a phone. Shared tokens, square corners, plus four road-sign colours on
`.pk-app` (`--pk-blue`, `--pk-brown`, `--pk-sun`, `--pk-yellow`). Each kind of parking has a mark and words (P, clock, ?, €, bag, card), and
map markers differ by shape: square = free, diamond = check who may park, circle = viewpoint or beach. Classes prefixed `pk-`.

## Theme

- One controller: the first script in `_layouts/default.html` picks the saved choice (localStorage `theme`),
  else the system setting, and sets `data-theme` on `<html>` before anything is drawn (no flash).
- The header button (`assets/site.js`) switches and saves; until a visitor chooses, the site follows the system
  setting live. The phone browser bar (`meta theme-color`) follows the theme.
- Without JavaScript, a `prefers-color-scheme` copy of the dark colours applies. `scripts/check_tokens.py` keeps
  the two copies identical in every deploy.
- Charts with a dark version: `_includes/art.html` shows the matching one.

## Products with their own look (deliberately not forced into the portfolio theme)

India–EU Trade (`body.tr-page`, inherits the tokens and names the two sides), BREAK RSA (a dark game screen in both themes),
Free Parking (Irish road-sign colours), Cost Rental, and the embeddable rent box `rent/embed/` (system theme only,
it lives inside other people's pages).

## One stylesheet, six small extras

`assets/site.css` is on every page (23 KB sent). Styles only one product needs are in `cost-rental.css`, `free-parking.css`, `india-eu-trade.css`,
`permits.css`, `rent.css` and `rsa.css`; `_layouts/default.html` adds the right one by the page's address, or by `css:` in the page's front matter.

## Tests

- `node scripts/lang_test.js <address>`: by hand after changes to the header, languages or design (12 translated pages, 10 widths, both themes).

- `python3 scripts/check_tokens.py`: every deploy.
- `node scripts/products_test.js <address>`: by hand after any change that touches more than one of the five tools, or Cost Rental.
- `node scripts/rent_test.js <address>`: by hand after changes to /rent/ (figures, search, sums, errors, six widths in both themes).
- `node scripts/permits_test.js <address>`: by hand after changes to /employment-permits/ (figures, search, section bar, eight widths in both themes).
- `node scripts/theme_test.js <address>`: by hand after design changes. Checks 16 pages × 2 themes × 4 widths for
  theme before first paint, no sideways overflow, no script errors, readable header/footer text, current-page marking,
  then the remembered choice, the system setting, keyboard use of the phone menu, and the home page's threshold field and links.
