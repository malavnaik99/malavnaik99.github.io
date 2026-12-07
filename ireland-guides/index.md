---
layout: default
title: "Ireland Guides: Rent, Cost Rental, Parking, Dublin Bikes and Living in Ireland"
seo_title: "Ireland Guides: Rent, Dublin Bikes & More"
breadcrumb: "Ireland Guides"
permalink: /ireland-guides/
description: "Free guides to living in Ireland by Malav Naik: Cost Rental homes open now and an eligibility checker, a free parking finder with sunrise and sunset spots, rents in every county, the Rent Tax Credit, rent vs minimum wage, Dublin Bikes statistics and a first-30-days checklist, from official and open data."
# A guide is listed only once its page exists, so nothing here links to a page that isn't built yet.
guides:
  - url: /cost-rental/
    name: "Cost Rental homes open now"
    text: "Every Cost Rental (Starter Homes for Renters) scheme taking applications in Ireland, with rents, closing dates and the official link to apply, checked against each landlord's own page."
  - url: /cost-rental/eligibility/
    name: "Cost Rental eligibility checker"
    text: "Work out your net household income the way the rules count it, compare it with the €66,000 (Dublin) or €59,000 limit, and see the most rent that passes the 35% test."
  - url: /cost-rental/how-to-apply/
    name: "How to apply for Cost Rental"
    text: "The steps from advert to keys, the lottery, the 72-hour document deadline, the documents to get ready now and the mistakes that get applications rejected."
  - url: /free-parking/
    name: "Free Parking Ireland"
    text: "Car parks marked free near any town in Ireland, and free car parks next to viewpoints and beaches for the sunrise or sunset, with today's times. From OpenStreetMap, plus the accessible parking bays the Dublin councils and Galway City publish."
  - url: /rent/
    name: "Irish Rent Reality Check"
    text: "The average new rent in every county, town and Dublin district since 2008, how much of a typical wage it takes, and a page for each of the 26 counties. Official RTB data via the CSO, refreshed weekly."
  - url: /dublin-bikes/
    name: "Dublin Bikes statistics"
    text: "Estimated pickups per month, the busiest and quietest stations, the busiest hours and how rain changes use. Updated monthly from open Dublinbikes and Met Éireann data."
  - url: /rent-tax-credit/
    name: "Rent Tax Credit 2027: what it's worth in your county"
    text: "What the 2027 Rent Tax Credit is worth against the average rent in every county, a calculator, who can claim and how to claim it in myAccount, from Revenue and Budget 2027."
  - url: /rent-vs-minimum-wage/
    name: "Rent vs minimum wage, by county"
    text: "How many hours a month on the 2027 minimum wage it takes to pay the average new rent in each of the 26 counties, with a chart you can download."
  - url: /blog/dublin-bikes-before-it-ends/
    name: "Dublin Bikes before it ends"
    text: "The busiest and quietest stations, the busiest hours, the rain effect and the stations most often empty or full, before the current scheme's contract ends in September 2027."
  - url: /living-in-ireland/first-30-days/
    name: "Your first 30 days in Ireland: a checklist by stamp"
    text: "The first things to do after you arrive, in order, each with its official page: immigration registration, PPS number, Revenue myAccount, your first job, a GP and getting around."
  - url: /living-in-ireland/
    needs_review: true  # listed only once a row in _data/stamps.yml is reviewed
    name: "Living in Ireland: stamp by stamp"
    text: "For each immigration stamp, the official pages to check for work, healthcare, tax, payments, housing and citizenship."
---
<p class="label">Ireland Guides</p>
<h1>Ireland Guides</h1>
<p class="lead">Free, practical guides for anyone living in Ireland or planning a move here, built from official and open data. Each one shows where its numbers come from and when they were last updated.</p>

{% for g in page.guides %}{% assign live = site.html_pages | concat: site.posts | where: "url", g.url | first %}{% if g.needs_review %}{% include stamps-live.html %}{% unless stamps_live %}{% assign live = nil %}{% endunless %}{% endif %}{% if live %}
## [{{ g.name }}]({{ g.url | relative_url }})
{{ g.text }}
{% endif %}{% endfor %}

I'm Malav Naik, a Data & GenAI Engineer in Dublin. I build these as open-data projects: [read how they're made]({{ '/work/' | relative_url }}), or [tell me about an error]({{ '/contact/' | relative_url }}).
