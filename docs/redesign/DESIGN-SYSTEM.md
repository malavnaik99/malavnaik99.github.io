# malavnaik.com design system (Phase 1, Dec 2026)

One stylesheet, `assets/site.css`. Every setting below is a CSS variable defined at its top. New CSS uses these
variables, never typed-in colours or sizes. Concept: premium editorial + modern engineering (serif headlines, square
edges, one cobalt accent, hairline rules, an ink band for the footer and dark sections).

## Colours (change with the theme)

| Role | Variable | Light | Dark |
|---|---|---|---|
| Page background | `--bg` | `#F1EEE7` warm ivory | `#121418` ink |
| Second background (bands, panels) | `--paper2` | `#EAE6DC` | `#181B20` |
| Surface (cards) | `--card` | `#FFFFFF` | `#1B1E24` |
| Raised surface | `--card-2` | `#FBFAF7` | `#22262D` |
| Main text | `--text` | `#171A20` (15:1) | `#F2F1EC` (16:1) |
| Secondary text | `--sub` | `#3A3833` | `#C9CBD1` |
| Faint text, metadata | `--muted` | `#5F5B55` (5.8:1) | `#A3A6AE` (7.6:1) |
| Borders / hairlines | `--line` | `#D6D0C4` | `#2C3038` |
| Stronger border (hover) | `--line-strong` | `#A9A091` | `#464C57` |
| Accent (links, current page, focus) | `--accent` | `#2A4FD6` (5.7:1) | `#7C97FF` (6.8:1) |
| Accent on hover | `--accent-hover` | `#1F3FB8` | `#9DB1FF` |
| Text on accent | `--on-accent` | `#FFFFFF` | `#0A0B0D` |
| Success / warning / error | `--ok` `--warn` `--bad` | `#047857` `#B45309` `#B91C1C` | `#34D399` `#FBBF24` `#F87171` |
| Ink band (footer, dark sections) | `--band` | `#171A20` | `#0A0B0D` |

Ink band text (same in both themes, the band is always dark): `--band-text #E9ECF5`, `--band-sub #C9CEDA`,
`--band-muted #9AA0AE`, `--band-line #343846`, `--band-accent #7C97FF`. Code colours: `--c-key --c-str --c-com --c-num --c-fn`.
Neither theme uses pure black or pure white for the page background.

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
| Menu item | `.site-nav a` | Secondary text; current page: text colour + 2 px accent underline (left bar on phones) |
| Card | `.card` / `--card` | Surface colour, hairline border, square |
| Badge / tag | `.tag`, `.chips li` | Mono, small, accent on tint / hairline |
| Divider | `hr` | 1 px `--line` |
| Form fields | `input`, `select` | Hairline border, focus ring |
| Label | `.label` | Mono caps kicker |

## Home page (Phase 2)

Its own components, all prefixed `hm-` (listed in `HOME-PAGE.md`). `.hm-ink` turns any section into the ink band and
resets the colour variables inside it, so buttons and links work there unchanged.

## Case studies (Phase 3)

`layout: study`, classes prefixed `st-`, reusing `.hm-facts`, `.hm-flow` and `.hm-ink`. See `CASE-STUDY.md`.

## Work page (Phase 3)

Classes prefixed `wk-`: `.wk-main` (flagship: text and picture, one of them on the ink band), `.wk-rows` (supporting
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
`.ab-rules` (how I work), `.ab-open` (the ink band) and `.ab-two` (education and profiles).

## Ireland Guides front page (Phase 3)

Classes prefixed `ig-`: `.ig` (one group, on `.hm-list` with a dated `.hm-figure`) and `.ig-how` (how the data is kept current).

## Rent (Dec 2026)

`body_class: rr-page` on /rent/ and its 382 place pages: forest green instead of cobalt inside `main` only (header and footer keep the site's
colours). Extra colours there: `--tint` (sage panel), `--field` (borders of inputs, 3:1), `--caution` / `--caution-bg` (amber,
only for "this figure has a catch"), `--line-1` to `--line-3` (chart lines, checked for colour blindness). Serif headings at
28px and up, Inter below; figures in Inter with equal-width digits. Classes prefixed `rr-`: what all these pages share is at the end of
`assets/site.css`, the tool's own layout is in `rent/index.html` and its behaviour in `assets/rent.js`. The place pages are
written by `scripts/rent_build.py`; their top bar is `_includes/rent-bar.html`. If the page ever looks wrong, removing the `body_class` line (for place pages: in the script, then `--pages-only`) gives the site's normal colours.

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

India–EU Trade (`body.tr-page`, inherits the tokens and adds its own), BREAK RSA (a dark game screen in both themes),
Free Parking (Irish road-sign colours), Cost Rental, and the embeddable rent box `rent/embed/` (system theme only,
it lives inside other people's pages).

## Tests

- `python3 scripts/check_tokens.py`: every deploy.
- `node scripts/products_test.js <address>`: by hand after any change that touches more than one of the five tools, or Cost Rental.
- `node scripts/rent_test.js <address>`: by hand after changes to /rent/ (figures, search, sums, errors, six widths in both themes).
- `node scripts/permits_test.js <address>`: by hand after changes to /employment-permits/ (figures, search, section bar, eight widths in both themes).
- `node scripts/theme_test.js <address>`: by hand after design changes. Checks 16 pages × 2 themes × 4 widths for
  theme before first paint, no sideways overflow, no script errors, readable header/footer text, current-page marking,
  then the remembered choice, the system setting, keyboard use of the phone menu, and the home page's threshold field and links.
