---
title: "Employment Permits 2025 dashboard"
summary: "Which Irish sectors and employers sponsor work permits, and when – an interactive dashboard built from the official 2025 dataset."
problem: "International students in Ireland rarely know which employers sponsor work permits, or when hiring peaks."
approach: "Cleaned the official 2025 permits dataset, grouped companies into sectors and built a single-page Chart.js dashboard."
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
featured: false   # false = shown in the compact "Also built" list on /work/
demo_url: /permits-2025/
code_url: https://github.com/malavnaik99/malavnaik99.github.io/tree/main/permits-2025
tech: [Excel, Data cleaning, Chart.js, JavaScript]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the Employment Permits 2025 dashboard show?"
    a: "Which Irish sectors and employers were issued employment permits in 2025, and when: total permits, the top sector, the peak month, the top employer, a monthly chart, a sector breakdown and a searchable table of top employers."
  - q: "Where does the data come from?"
    a: "From the official Permits Issued to Companies – 2025 dataset: 31,044 permits. I standardised company names, grouped companies into sectors and added up permits by company, sector and month."
  - q: "How was it built?"
    a: "With Chart.js and plain JavaScript on a single page, so it loads fast and needs no server."
  - q: "Can I see it?"
    a: "Yes: [open the dashboard](/permits-2025/). The code is [on GitHub](https://github.com/malavnaik99/malavnaik99.github.io/tree/main/permits-2025)."
---
## The problem
International students and early-career professionals in Ireland often don't know which employers actually sponsor work permits, or when in the year hiring peaks.

## What I built
A single-page dashboard over the official *Permits Issued to Companies – 2025* dataset: total permits, top sector, peak month and top employer, a monthly chart, a sector breakdown and a searchable table of top employers.

## How it works
1. Cleaned the public dataset: standardised company names and grouped companies into sectors.
2. Aggregated permits by company, sector and month.
3. Built the page with Chart.js and plain JavaScript, in the same design as the rest of this site, so it loads fast and needs no server.

## What I learned
Public labour-market data can answer very practical career questions, if it's cleaned and presented for the people asking them.
