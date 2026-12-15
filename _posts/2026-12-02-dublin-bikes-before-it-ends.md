---
title: "Dublin Bikes before it ends: what the data says about 115 stations"
seo_title: "Dublin Bikes Before It Ends: 115 Stations"
slug: dublin-bikes-before-it-ends
description: "The Dublinbikes contract ends in September 2027. Before it does: the busiest and quietest stations, the busiest hours, what rain does and which stations are often empty or full, from my open data."
tags: [dublin, dublinbikes, opendata, dataengineering]
image: "/images/og/dublin-bikes-before-it-ends.png"
image_alt: "Dublin Bikes before it ends: what the data says about 115 stations. By Malav Naik, malavnaik.com"
---
{%- comment -%} Every number below comes from the latest _data/bikes/<month>.json (scripts/bikes_report.py), so it updates with each monthly report. {%- endcomment -%}
{%- assign months = site.data.bikes | sort -%}{%- assign m1 = months | last -%}{%- assign m0 = months | first -%}{%- assign r = m1[1] -%}{%- assign first = m0[1] -%}

The Dublinbikes scheme is changing. JCDecaux owns the 1,600 bikes and their stands at 115 hire stations, and its agreement with Dublin City Council **expires in September 2027**. Under the council's new scheme, the council will own the stations and possibly also the bikes ([The Irish Times, 22 May 2026](https://www.irishtimes.com/ireland/dublin/2026/05/22/loss-making-since-day-one-dublinbikes-scheme-to-be-discontinued-after-17-years/)).

Since {{ first.period.first_day | date: "%-d %B %Y" }}, my [bikes and weather pipeline](/projects/dublin-bikes-pipeline/) has recorded every station's bikes and free docks every 15 minutes. This is what the data shows about how the current scheme is used, so there is a record of it before it changes. The figures below are for **{{ r.period.label }}**, the latest month in the data, across {{ r.coverage.stations_reported }} of the {{ r.coverage.stations_in_feed }} stations in the feed.

**How I count pickups:** whenever a station has fewer bikes than 15 minutes earlier, I count the difference as pickups, so the numbers are estimates (bikes moved by the rebalancing vans count too). See [how these numbers are made](/dublin-bikes/#methodology).

{% include bikes-edition.html month=r.month hub=true %}

## Explore it yourself

- [Dublin Bikes statistics](/dublin-bikes/): every month so far, updated by itself each month.
- [The live map](/#live-map): every station, right now, on the home page.
- The open data, CC BY 4.0: [raw 15-minute snapshots](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw) and [modelled hourly tables](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts) on Hugging Face.

Bikes: Dublinbikes feed, Dublin City Council / JCDecaux. Weather: Met Éireann.
