---
title: "Employment permits in Ireland"
summary: "Every employment permit Ireland has issued since 2011, by month, sector, county and nationality, with a search of every employer since 2020. Updated from the official files each month."
problem: "International students and workers in Ireland can't easily see which employers have been issued work permits, and the official files are easy to misread."
approach: "A Python pipeline that saves every edition of the official workbooks, checks that they agree, and builds a static page from them."
result: "One free page that covers every year since 2011 and lists its known faults."
description: "How Malav Naik, Data & GenAI Engineer, turned 72 official Irish employment permit workbooks into one checked public record, and what his first version got wrong."
order: 8
# Project row (home page and /work/)
oneline: "Irish employment permits since 2011, by month, sector and employer, checked against the official files every month."
icon: /images/icons/permits-2025.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/permits-2025.png, width: 1200, height: 630, alt: "Employment permits in Ireland: 72 official workbooks, made into one checked record. By Malav Naik, malavnaik.com" }
category: tools
meta: "Data pipeline · Python · Official data"
tagline: "72 official workbooks, made into <em>one checked record</em>."
stats:
  - { claim: names, label: "employer names you can search" }
try_url: "/employment-permits/"
try_label: "Open the page"
demo_url: /employment-permits/
code_url: https://github.com/malavnaik99/malavnaik99.github.io/blob/main/scripts/permits_data.py
tech: [Python, GitHub Actions, Jekyll, JavaScript]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "Where does the data come from?"
    a: "From the four workbooks a year that the Department of Enterprise, Tourism and Employment publishes: employers, sectors, nationalities and counties."
  - q: "How is it kept up to date?"
    a: "A program looks for new workbooks four times a month. It saves them before checking them, and uses the figures only if everything adds up."
  - q: "Why does it start in 2011?"
    a: "The 2009 and 2010 workbooks disagree with each other on the yearly totals. Sectors and employers start in 2020, because the older files use other sectors and have gaps."
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Data pipeline
lede: "A public record of Irish employment permits since 2011. It keeps every edition of the official files, because the Department overwrites them each month."
buttons:
  - { label: "Open the page", url: "/employment-permits/" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/malavnaik99.github.io/blob/main/scripts/permits_data.py" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "February 2026, rebuilt December 2026" }
  - { k: Stack, v: "Python, GitHub Actions, Jekyll, JavaScript" }
  - { k: Data, v: "Department of Enterprise, four workbooks a year" }
results:
  - { claim: workbooks, label: "official workbooks saved, 2009 to November 2026" }
  - { claim: names, label: "employer names in the search, 2020 to November 2026" }
  - { claim: missing, label: "permits missing from the official 2019 employer file, found by adding up its rows" }
system:
  - { name: Find, text: "Look for the newest workbooks on the Department's page", when: "four times a month" }
  - { name: Save, text: "Keep every edition untouched, with its fingerprint", when: "before any check" }
  - { name: Check, text: "Every row and column adds up, and all four workbooks agree", when: "or it stops" }
  - { name: Join, text: "Tidy the labels from a public list. Never guess, never merge similar employers", when: "Python" }
  - { name: Publish, text: "One data file for the page, and tables to download", when: "static files" }
decisions:   # checked against scripts/permits_build.py and scripts/permits_data.py on 23 Dec 2026
  - what: "Save first, check second"
    why: "The Department overwrites its files. A strict check that threw away a faulty edition would lose it for good."
    cost: "Faulty editions stay in the archive, marked as failed."
  - what: "Compare the same months only"
    why: "A part year against a full year always looks like a fall."
    cost: "Counties and nationalities have no months in the official files, so they are compared by share."
  - what: "Don't merge employers that look alike"
    why: "Two similar names can be two companies."
    cost: "One employer can have several rows. The search shows similar names together and says why."
---
## The problem
International students and early-career professionals in Ireland often don't know which employers have been issued work permits. The official files answer that, but one spreadsheet at a time, and they are easy to misread.

## How it works
{% include study/system.html %}

## Decisions
{% include study/decisions.html %}

## What I got wrong
The employer file has no sectors in it. My first version **guessed them from company names**, and put technology at 52.8% of all 2025 permits. In December 2026 I checked that against the Department's own sector file:

| Sector | My first version | Official figure |
|---|---|---|
| Technology (IT and communication) | 52.8% | **11.7%** |
| Health and social work | 22.2% | **25.6%** |

Both files add up to the same 31,044 permits, so the difference was all in the guessing. The page also said "when hiring peaks". The month in the data is when a permit was issued, which depends on how fast applications are processed.

**The lesson:** look for the official answer before building your own, and test a surprising number before publishing it.

## What reading the files closely showed
- **A missing month.** The official 2019 employer file has no August. Its own total is higher than the sum of its rows.
- **Figures that change quietly.** Totals for early 2026 went up after they were first published. The page now lists every change it sees.
- **A misleading comparison.** 2025 was unusually low, so any rise measured only against it looks like a boom. The page always shows the year before as well.

## Limits
- **Permits, not people or vacancies.** An employer with many permits may not be hiring today.
- **No permit types, jobs or salaries.** They aren't in the official workbooks.
- **Open questions.** The Department doesn't say whether renewals are counted since 2020, or whether a county is the place of work.
