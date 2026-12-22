---
title: "Employment Permits 2025 dashboard"
summary: "Which Irish sectors and employers sponsor work permits, and when – an interactive dashboard built from the official 2025 dataset."
problem: "International students in Ireland rarely know which employers sponsor work permits, or when hiring peaks."
approach: "Combined the official 2025 company and sector files into a single-page Chart.js dashboard."
result: "A searchable, serverless dashboard of permits by sector, month and employer."
description: "An interactive dashboard by Data & GenAI Engineer Malav Naik analysing employment permits issued to companies in Ireland in 2025: sectors, top employers and monthly demand."
order: 8
# Project row (home page and /work/)
oneline: "Which Irish sectors and employers sponsor work permits, and when: a dashboard of the official 2025 data."
icon: /images/icons/permits-2025.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/permits-2025.png, width: 1200, height: 630, alt: "Employment Permits 2025 dashboard: Who sponsors work permits in Ireland, and when. By Malav Naik, malavnaik.com" }
category: tools
meta: "Dashboard · Chart.js · 2025 data"
tagline: "Who sponsors work permits in Ireland, <em>and when</em>."
stats:
  - { value: "31,044", label: "permits in the official 2025 data" }
try_url: "/permits-2025/"
try_label: "Open the dashboard"
demo_url: /permits-2025/
code_url: https://github.com/malavnaik99/malavnaik99.github.io/tree/main/permits-2025
tech: [Excel, Chart.js, JavaScript]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the Employment Permits 2025 dashboard show?"
    a: "Which Irish sectors and employers were issued employment permits in 2025, and when: total permits, the top sector, the peak month, the top employer, a monthly chart, a sector breakdown and a searchable table of the 25 largest employers."
  - q: "Where does the data come from?"
    a: "From two files published by the Department of Enterprise: permits by company and permits by sector, both adding up to 31,044 permits for 2025."
  - q: "How was it built?"
    a: "With Chart.js and plain JavaScript on a single page, so it loads fast and needs no server."
  - q: "Can I see it?"
    a: "Yes: [open the dashboard](/permits-2025/). The code is [on GitHub](https://github.com/malavnaik99/malavnaik99.github.io/tree/main/permits-2025)."
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Dashboard
lede: "Which Irish employers and sectors were issued work permits in 2025, and when. For students and workers planning a move."
buttons:
  - { label: "Open the dashboard", url: "/permits-2025/" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/malavnaik99.github.io/tree/main/permits-2025" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "February 2026, corrected December 2026" }
  - { k: Stack, v: "Chart.js, JavaScript, Excel" }
  - { k: Data, v: "Department of Enterprise, permits by company and by sector" }
results:
  - { value: "31,044", label: "permits issued in 2025, to 8,330 companies" }
  - { value: "25.6%", label: "went to health and social work, the largest sector" }
  - { value: "11.7%", label: "went to IT and communication, the second largest" }

---
## Who actually sponsors work permits?
International students and early-career professionals in Ireland often don't know which employers sponsor work permits, or when in the year hiring peaks.

## What it shows
A single page with the totals, a chart for each month, the sectors, and a searchable table of the 25 employers with the most permits. The charts load only when you reach them, and there is no server to run.

## What I got wrong
The company file has no sectors in it. The first version **guessed them from company names**, and put technology at 52.8% of all permits. In December 2026 I checked that against the Department's own sector file:

| Sector | My first version | Official figure |
|---|---|---|
| Technology (IT and communication) | 52.8% | **11.7%** |
| Health and social work | 22.2% | **25.6%** |

Both files add up to the same 31,044 permits, so the difference was all in the guessing. The dashboard now uses the official sectors and says so at the top.

**The lesson:** look for the official answer before building your own, and test a surprising number before publishing it.

## Limits
- **Permits, not people or vacancies.** An employer with many permits in 2025 may not be hiring today.
- **Companies are counted separately.** Amazon appears under several company names, so its total is spread across rows.
- **One year.** It shows 2025 only, so it can't show a trend.
