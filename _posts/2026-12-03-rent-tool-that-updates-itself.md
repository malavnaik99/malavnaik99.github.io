---
title: "My Rent Tool Updates Itself Every Week. Here's What Stops It Publishing Bad Data"
seo_title: "A Self-Updating Data Tool With Checks"
slug: rent-tool-that-updates-itself
description: "How the Irish Rent Reality Check refreshes official CSO data every week with GitHub Actions, refuses to publish anything that fails a check, and reports problems as plain-English GitHub Issues."
series: data-engineering
tags: [dataengineering, githubactions, python, opendata]
image: "/images/og/rent-tool-that-updates-itself.png"
image_alt: "A rent tool that updates itself: Weekly official data, checked before it goes live. By Malav Naik, malavnaik.com"
linkedin_intro: "I built a rent tool for every Irish county that updates itself from official CSO data every week. The hard part wasn't the download. It was making sure it never publishes bad numbers, and tells me in plain English when something breaks. Here's how it works."
---
{%- comment -%} Every number below is from data/rent/meta.json, scripts/rent_build.py or .github/workflows/rent-refresh.yml as of the post date. {%- endcomment -%}
{%- assign M = site.data.rent_summary -%}

The [Irish Rent Reality Check](/rent/) shows the average rent of a new tenancy in every Irish county, town and Dublin district, with a page for each of the 26 counties. I run it alone, next to a full-time job, so it has one hard requirement: **it has to keep itself up to date, and it must never put wrong numbers on the site.**

This post is about how it does that. The cleaning itself is in an earlier post, [70% of Ireland's rent table is empty](/blog/cleaning-irish-rents-open-data/).

## What runs, and when

Every Wednesday at 05:23 UTC, a GitHub Actions workflow runs one Python script (standard library only, no packages to keep updated). It:

1. **Downloads two official tables** from the Central Statistics Office's open data API: RIH02, the Residential Tenancies Board's average monthly rent of new tenancies, and DEA05, median weekly earnings by county.
2. **Cleans and checks them** (more on the checks below).
3. **Compares with what's live.** The CSO only publishes new rents a few times a year, so most weeks nothing has changed, and the run stops there.
4. **If the data changed and every check passed,** it saves the new data, rewrites the 26 county pages, commits to the repository and starts the deploy. The site updates a few minutes later.

There's no server and no database: the data is two JSON files in the repository, and the site is plain static files.

## Check first, then write

The rule that matters most: **the script checks everything before it writes anything.** If one check fails, it writes nothing and exits with an error. The live site keeps showing the last good data.

The checks are deliberately boring. Each one catches a way the source could go wrong:

- **The table's shape:** the expected columns are there, and the statistic is still the RTB rent report.
- **No duplicates:** one rent per half-year, place, bedroom count and property type.
- **Plausible values:** every rent is between €50 and €20,000, and each county's latest average is between €300 and €6,000.
- **Nothing went missing:** between 150,000 and 600,000 published rents, never more than 2% fewer than last time, all 26 counties present, and the latest half-year never goes backwards.
- **Complete latest figures:** every county has a rent for the newest half-year. A half-finished release is held back, not published.
- **Every place maps to a county:** if the CSO adds a place with a new kind of name, the run stops and says which one, instead of guessing.

The script also tests its own code before each run, and after writing the pages it confirms each county page shows the right rent and at least 150 words of text.

When I wrote this, the data held 201,912 published rents for 437 places. The latest figures on the site are for {{ M.latest_label }}.

## When it breaks, it tells me in plain English

A red cross in the Actions tab is easy to miss, so a failed run also **opens a GitHub Issue**. The issue says:

- **what happened**, and that the live site is fine;
- **the reason**, quoted from the run (the line starting `CHECK FAILED`);
- **what to do**, pointing to a runbook with a table of "the message says → it means → do this".

When the next run succeeds, the issue **closes itself** with a link to that run. There's one more issue it can open: in a new year, a warning asks for the new tax rates, because the "can you afford it?" estimate uses take-home pay. The rents keep updating in the meantime.

## What I learned

- **Assume the source will change.** Official tables get renamed, republished and extended. Checking the shape and size of the data catches that before readers do.
- **Failing loudly beats publishing quietly.** Stale data with a correct date is fine. Wrong data with today's date is not.
- **Write the alert for the person who'll read it.** That's usually me, months later, with no memory of the code. The issue explains the problem and the fix in plain English.
- **Fewer moving parts, less maintenance.** One script, the standard library and a scheduled workflow. There's nothing to patch or pay for.

## See it for yourself

- The tool: [Irish Rent Reality Check](/rent/), with a page for every county, such as [Dublin](/rent/dublin/).
- Built on the same data: [the Rent Tax Credit for every county](/rent-tax-credit/) and [hours on minimum wage to pay the rent](/rent-vs-minimum-wage/).
- The cleaned dataset is open under CC BY 4.0 on [Kaggle](https://www.kaggle.com/datasets/malavnaik/irish-rents-rtb) and [Hugging Face](https://huggingface.co/datasets/Malavnaik/irish-rents-rtb).

Rents: CSO table RIH02, RTB Average Monthly Rent Report, CC BY 4.0.
