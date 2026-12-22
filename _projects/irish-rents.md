---
title: "Irish rents 2008–2025: a cleaned open dataset"
summary: "The official average rent of new tenancies in every Irish county, town and area since 2008, cleaned into one tidy, documented table and published on Kaggle and Hugging Face."
problem: "Ireland's official rent table has 674,352 rows, codes repeated as labels and 70% empty cells."
approach: "A reproducible Python cleaning pipeline with a Kaggle notebook that rebuilds the data from the official source."
result: "201,912 rents for 437 places, 2008–2025, published on Kaggle and Hugging Face."
resume: "A repeatable cleaning pipeline that turns the official rent table into one open dataset: 201,912 rents for 437 places. Python, pandas, Kaggle, GitHub Actions."   # shown on /resume/ and in its PDF
description: "A cleaned open dataset of RTB average rents from the CSO, 2008–2025, by Data & GenAI Engineer Malav Naik, with a reproducible cleaning notebook."
order: 5
# Project row (home page and /work/)
oneline: "The official average rent of new tenancies in every Irish county, town and area since 2008, as one tidy table."
icon: /images/icons/irish-rents.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/irish-rents.png, width: 1200, height: 630, alt: "Irish rents 2008–2025: a cleaned open dataset: Official Irish rents since 2008, in one tidy table. By Malav Naik, malavnaik.com" }
category: pipelines
meta: "Open data · pandas · Kaggle"
tagline: "Official Irish rents since 2008, in <em>one tidy table</em>."
stats:
  - { value: "201,912", label: "rents, 2008–2025" }
  - { value: "437", label: "places: counties, towns and areas" }
  - { value: "674,352", label: "rows in the raw official table" }
try_url: "/rent/"
try_label: "Try the rent tool"
code_url: https://github.com/malavnaik99/irish-rents-dataset
demo_url: https://www.kaggle.com/datasets/malavnaik/irish-rents-rtb
tech: [Python, pandas, Kaggle, Hugging Face Datasets, GitHub Actions, CSO open data]
# Shown at the end of the page, with FAQPage schema (_includes/faq.html, _includes/sources.html).
faq:
  - q: "Where does this Irish rent data come from?"
    a: "From CSO table [RIH02](https://data.cso.ie/table/RIH02), the RTB Average Monthly Rent Report: the average monthly rent of new tenancies registered with the Residential Tenancies Board, published by the Central Statistics Office."
  - q: "What does the cleaned dataset contain?"
    a: "201,912 rents for 437 places (all 26 counties, 36 towns, cities and Dublin postal districts, and 375 smaller areas), every half-year from 2008 to 2025, by number of bedrooms and property type."
  - q: "Is the rent data free to use?"
    a: "Yes. The source data is © Central Statistics Office and Residential Tenancies Board, licensed CC BY 4.0, and the cleaned dataset uses the same licence: reuse it with credit."
  - q: "Why are some rents missing?"
    a: "The RTB leaves a cell empty when too few new tenancies were registered for a reliable average. Those rows are dropped and the reason is documented, so nobody averages in a zero."
  - q: "Is this what every tenant pays?"
    a: "No. These are averages for new tenancies only, not what all tenants pay, and they're not adjusted for inflation."
  - q: "Where can I download the dataset?"
    a: "On [Kaggle](https://www.kaggle.com/datasets/malavnaik/irish-rents-rtb) and [Hugging Face](https://huggingface.co/datasets/Malavnaik/irish-rents-rtb). A [Kaggle notebook](https://www.kaggle.com/code/malavnaik/cleaning-irish-rents-rtb) shows every cleaning step and rebuilds the data from the official source."
sources:
  - name: "CSO table RIH02: RTB Average Monthly Rent Report"
    url: https://data.cso.ie/table/RIH02
    note: "average monthly rent of new tenancies, © Central Statistics Office and Residential Tenancies Board, CC BY 4.0"
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Open data
lede: "Ireland's official rent table has 674,352 rows, and 70% of them are empty. This is the version you can use."
buttons:
  - { label: "Try the rent tool", url: "/rent/" }
  - { label: "Dataset on Kaggle", url: "https://www.kaggle.com/datasets/malavnaik/irish-rents-rtb" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/irish-rents-dataset" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "October 2026" }
  - { k: Stack, v: "Python, pandas, Kaggle, Hugging Face Datasets, GitHub Actions" }
  - { k: Data, v: "CSO table RIH02, Residential Tenancies Board (CC BY 4.0)" }
results:
  - { value: "201,912", label: "rents in one tidy table, 2008 to 2025" }
  - { value: "437", label: "places: 26 counties, 36 towns and districts, 375 smaller areas" }
  - { value: "17 of 26", label: "counties where new rents at least doubled in ten years" }
system:
  - { name: Download, text: "The official rent table, straight from the statistics office", when: "674,352 rows" }
  - { name: Trim, text: "Keep the readable labels, drop codes and columns that never change", when: "pandas" }
  - { name: Label, text: "Mark each place as a county, a town or a smaller area, and flag the totals", when: "437 places" }
  - { name: Check, text: "One row per place, half-year, size and type, and every rent between €50 and €20,000", when: "or it stops" }
  - { name: Publish, text: "The table with a data card, and a notebook that rebuilds it", when: "Kaggle, Hugging Face" }
decisions:   # checked against clean.py in irish-rents-dataset on 22 Dec 2026
  - what: "Drop the empty cells, never fill them"
    why: "Empty means too few new tenancies for a reliable average. It doesn't mean zero, and a guess would look official."
    cost: "Small places have gaps, so not every place can be compared in every half-year."
  - what: "Match counties by name"
    why: "My first attempt read the level from the location codes and found only 4 counties. Names find all 26."
    cost: "If the statistics office renames a place, the list in the code has to change too."
  - what: "Keep the totals, but flag them"
    why: "Rows such as \"All bedrooms\" are useful on their own."
    cost: "Anyone averaging the whole table has to filter them out first."

---
## Good data that is hard to use
The Residential Tenancies Board records the average rent of every new tenancy, and the Central Statistics Office publishes it. But every category is repeated as a code and a label, and **70% of the cells are empty**.

The [Irish Rent Reality Check](/rent/) turns this data into a free tool: pick any area to see its rent, how it has changed, how much of typical pay it takes, and where your budget fits.

## The system
{% include study/system.html %}

The same notebook runs in two places, GitHub Actions and Kaggle, and both produce the same 201,912 rows.

## Decisions and trade-offs
{% include study/decisions.html %}

## What the data shows
Average monthly rent for a new tenancy, all homes:

{% include study/rents-chart.html %}

- **Dublin** fell from €1,325 in early 2008 to **€1,004 in early 2011**, then more than doubled to **€2,162** by late 2025.
- In the last ten years (late 2015 to late 2025), rents **at least doubled in 17 of the 26 counties**. The biggest rises were in **Longford (+156%)**, **Limerick (+146%)** and **Roscommon (+133%)**. Dublin rose 67%, from a much higher starting point.
- Late 2025, the most expensive counties were **Dublin (€2,162)**, **Wicklow (€1,739)** and **Kildare (€1,719)**; the least expensive were **Donegal (€992)**, **Leitrim (€1,010)** and **Monaghan (€1,034)**.

*These are averages for **new** tenancies only, not what all tenants pay, and they're not adjusted for inflation.*

## Limits
- **New tenancies only.** This is what new renters agreed to pay, not what everyone pays.
- **Euro of the day.** The rents are not adjusted for inflation.
- **Averages.** They hide the spread between the cheapest and the dearest homes.

## Evidence
- [Dataset on Kaggle](https://www.kaggle.com/datasets/malavnaik/irish-rents-rtb) and [on Hugging Face](https://huggingface.co/datasets/Malavnaik/irish-rents-rtb)
- [Cleaning notebook on Kaggle](https://www.kaggle.com/code/malavnaik/cleaning-irish-rents-rtb)
- [Code on GitHub](https://github.com/malavnaik99/irish-rents-dataset)
- [How the rent tool updates itself](/blog/rent-tool-that-updates-itself/): the weekly refresh, its checks and its alerts
