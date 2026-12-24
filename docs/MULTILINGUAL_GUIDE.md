# Languages: English, Gujarati, Hindi

Exactly three languages. English is the default. No other language is listed or planned in the code.

## What a visitor gets

| Page | English | ગુજરાતી and हिन्दी |
|---|---|---|
| Home | `/` | Own page: `/gu/`, `/hi/` |
| Rent tool | `/rent/` | **The whole tool**: `/gu/rent/`, `/hi/rent/`. Place names stay in English letters, as on leases and signs, and so do the downloaded picture and CSV file |
| The other four tools | `/cost-rental/`, `/employment-permits/`, `/free-parking/`, `/india-eu-trade/` | A guide in the language: `/gu/cost-rental/`, `/hi/cost-rental/`... It says what the tool does, how to use it, what its English words mean and what to be careful about, then opens the tool. **The tool itself is in English**, and the page says so |
| Every other page | English | Google's automatic translation, labelled "Automatic, by Google" in the menu |

- The menu is `_includes/lang-menu.html`: language names, no flags, the current one marked. It works by keyboard and without JavaScript.
- The language is in the address, so refresh, sharing and direct links work. Nothing is stored, and nobody is redirected because of their browser's language.
- Before 24 December 2026 the "ગુજરાતી" button only opened Google Translate's copy of a page. There was no Gujarati text in this project.

## Where things are

| File | What it holds |
|---|---|
| `_data/i18n/en.yml` | The shared English words (header, footer, tool names) and the English original of every translated line |
| `_data/i18n/gu.yml`, `_data/i18n/hi.yml` | The same lines, in the same order |
| `_data/i18n/rent.yml` | Every phrase of the rent tool in three columns: `page` (the page), `fill` (sentences around live figures), `faq`, `js` (what the script writes) |
| `_data/translations.yml` | Which pages exist in all three languages, and the day a person checked each one |
| `_includes/i18n/home.html`, `guide.html`, `notice.html` | The two page layouts and the "not checked yet" notice |
| `gu/`, `hi/` | One small file per page: its title and description |
| `scripts/i18n_check.py` | The checks below |
| `REVIEW-translations.md` | English beside Gujarati and Hindi, for the person who checks them. Written by the script, never published |

Live figures (rent, permits, car parks) come from the same data files as the English pages, so they never need translating.

## Rules for the words

- Words in “ ” are labels as the English tool shows them. They stay in English, or the visitor couldn't find the button.
- `[when]`, `[month]` and similar are filled in with a live figure. Keep them, in any position.
- Never change a number, limit or condition in one language only.
- Gujarati spelling of the name: માલવ નાયક. Hindi pages use "Malav Naik" until Malav gives his Hindi spelling.

## To correct a line

Tell Claude the page and the line, for example: "On the Gujarati Cost Rental page, change '...' to '...'". Or edit the line in `_data/i18n/gu.yml` yourself.

## How the rent tool is translated

There is one tool. `/gu/rent/` and `/hi/rent/` build the English page (`_includes/rent-tool.html`) and swap each phrase for its translation; the script (`assets/rent.js`)
looks its phrases up in the same file through `t("...")`. So a new figure, fix or feature reaches all three languages at once, and only new words need translating.
If a phrase is missing the English shows, and the deploy stops before that reaches anyone. To translate another tool, follow the same four steps: move its page into an
include, wrap its script's phrases in `t()`, write its word file, and add it to `scripts/i18n_check.py` and `scripts/lang_test.js`.

## To mark a page as checked

A page starts with no date in `_data/translations.yml`. Until it has one, it shows a notice, stays out of Google (`noindex`) and out of the sitemap,
and the English page doesn't point search engines to it. When someone who reads the language has checked it beside `REVIEW-translations.md`, tell Claude:

> mark Gujarati /rent/ checked

Claude puts the day in the file (`gu: "2027-01-05"`), and runs `python3 scripts/i18n_check.py --sheet`. The notice goes, and the page enters Google, the sitemap
and the language links (`hreflang`) at the next deploy.

## To add a page

1. Add its lines to all three files in `_data/i18n/`.
2. Add `gu/<page>/index.html` and `hi/<page>/index.html` (copy a neighbour).
3. Add a line to `_data/translations.yml`.
4. Run the checks.

## The checks

| Check | When | If it fails |
|---|---|---|
| Every English line has a Gujarati and a Hindi one, in the right script, with the same numbers, labels and `[..]` places | Every deploy | The deploy stops |
| Each built page has the right language, canonical address and title; unchecked pages are hidden from Google; no English sentence is left in the text | Every deploy | The deploy stops |
| Numbers and labels in the guides still appear in the English tools | Every deploy (warning) and Site health (weekly and after deploys) | A GitHub Issue opens |
| Every phrase of the rent tool is translated, with the same numbers, links and `{0}` places, and none is left over | Every deploy | The deploy stops |
| Twelve pages in a browser: ten widths, both themes, the menu by mouse, keyboard and without JavaScript. The rent tool: the same figures as in English for 14 links and 11 states, and no English sentence left | By hand: `node scripts/lang_test.js <address>` | |

The checks can't tell whether a sentence reads well or means the right thing. Only a person can.
