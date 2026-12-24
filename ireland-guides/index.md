---
layout: default
title: "Ireland Guides: Rent, Cost Rental, Parking, Dublin Bikes and Living in Ireland"
seo_title: "Ireland Guides: Rent, Dublin Bikes & More"
breadcrumb: "Ireland Guides"
permalink: /ireland-guides/
wide: true
description: "Free guides to living in Ireland: Cost Rental homes, rents in every county, the Rent Tax Credit, free parking, Dublin Bikes and your first 30 days."
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/ireland-guides.png, width: 1200, height: 630, alt: "Ireland Guides: Rent, housing, parking, bikes and your first month, from official and open data. By Malav Naik, malavnaik.com" }
# A guide is listed only once its page exists, so nothing here links to a page that isn't built yet.
# `fig` picks the live figure (worked out from the data files below); leave it out for a guide without one.
groups:
  - name: "Renting a home"
    guides:
      - url: /cost-rental/
        fig: cost
        name: "Cost Rental homes in Ireland"
        text: "Which Cost Rental (Starter Homes for Renters) schemes are taking applications, with rents, closing dates and the official link to apply, checked against the official listing or the landlord's own page."
        links:
          - { url: /cost-rental/eligibility/, label: "Cost Rental eligibility checker" }
          - { url: /cost-rental/how-to-apply/, label: "How to apply for Cost Rental" }
      - url: /rent/
        fig: rent
        name: "Irish Rent Reality Check"
        text: "The average new rent in every county, town and Dublin district since 2008, how much of a typical wage it takes, and a page for each of the 26 counties."
      - url: /rent-tax-credit/
        fig: credit
        name: "Rent Tax Credit: what it's worth in your county"
        text: "A calculator, who can claim, and how to claim it in myAccount, with the average rent in every county."
      - url: /rent-vs-minimum-wage/
        fig: wage
        name: "Rent vs minimum wage, by county"
        text: "How many hours a month on the minimum wage it takes to pay the average new rent in each of the 26 counties, with a chart you can download."
  - name: "Getting around"
    guides:
      - url: /free-parking/
        fig: parking
        name: "Free Parking Ireland"
        text: "Free car parks near any town, what is recorded about each one, and spots by viewpoints and beaches for the sunrise or sunset. Also the accessible bays the Dublin councils, Galway City and Kildare publish."
      - url: /dublin-bikes/
        fig: bikes
        name: "Dublin Bikes statistics"
        text: "The busiest and quietest stations, the busiest hours and how rain changes use, month by month."
      - url: /blog/dublin-bikes-before-it-ends/
        name: "Dublin Bikes before it ends"
        text: "What the data says about every station before the current scheme's contract ends in September 2027."
  - name: "Working in Ireland"
    guides:
      - url: /employment-permits/
        fig: permits
        name: "Employment permits in Ireland"
        text: "How many work permits are issued, by month, sector, county and nationality since 2011, and a search of employers since 2020. Past permits, not job openings."
  - name: "Trading with India"
    guides:
      - url: /india-eu-trade/
        name: "India–EU Trade Deal guide"
        text: "How duties change for your sector, year by year, and official places to find buyers and suppliers."
  - name: "Arriving in Ireland"
    guides:
      - url: /living-in-ireland/first-30-days/
        name: "Your first 30 days in Ireland: a checklist by stamp"
        text: "The first things to do, in order, each with its official page: immigration registration, PPS number, Revenue myAccount, your first job, a GP and getting around."
      - url: /living-in-ireland/
        needs_review: true  # listed only once a row in _data/stamps.yml is reviewed
        name: "Living in Ireland: stamp by stamp"
        text: "For each immigration stamp, the official pages to check for work, healthcare, tax, payments, housing and citizenship."
---
{%- comment -%} The figures, each from the same data file as the guide it belongs to, as "number|what it is|date". {%- endcomment -%}
{%- assign K = site.data.cost_rental_build %}{% assign N = site.data.rent_national %}{% assign R = site.data.rent_summary %}{% assign C = site.data.ireland_rates.rent_tax_credit %}{% assign W = site.data.ireland_rates.minimum_wage %}{% assign P = site.data.parking_summary -%}
{%- assign B = site.data.bikes | sort | last %}{% assign B = B[1] %}{% assign dub = R.counties | where: "id", "dublin" | first -%}
{%- assign wage_day = W.source.checked %}{% if R.data_updated_iso > wage_day %}{% assign wage_day = R.data_updated_iso %}{% endif -%}
{%- capture f_cost %}{% if K %}{{ K.lists.open | size }}|{% if K.lists.open.size == 1 %}scheme{% else %}schemes{% endif %} accepting applications|{{ K.built }}{% endif %}{% endcapture -%}
{%- capture f_rent %}{{ N.rent_eur }}|average new rent a month, {{ N.label }}|{{ N.updated }}{% endcapture -%}
{%- capture f_credit %}€{% include num.html n=C.max_single %}|most one person can claim for {{ C.year }}|{{ C.source_amount.checked }}{% endcapture -%}
{%- capture f_wage %}{{ dub.rent | divided_by: W.hourly | round }} hours|a month pay the average new rent in Dublin, before tax|{{ wage_day }}{% endcapture -%}
{%- capture f_parking %}{% assign sure = P.counts.free | plus: P.counts.free-limited %}{% include num.html n=sure %}|free car parks, public access recorded|{{ P.built }}{% endcapture -%}
{%- capture f_bikes %}{% include num.html n=B.estimated_pickups_per_day %}|estimated pickups a day, {{ B.period.label }}|{{ B.period.last_day }}{% endcapture -%}
{%- assign E = site.data.permits %}{% assign e_year = E.years | last %}{% assign e_month = E.to | append: "-01" | date: "%B %Y" -%}
{%- capture f_permits %}{% include num.html n=e_year.issued %}|permits issued{% if e_year.to_month == 12 %} in {{ e_year.year }}{% else %} this year, to {{ e_month }}{% endif %}|{{ E.published }}{% endcapture -%}
<p class="label">Free guides</p>
<h1>Ireland Guides</h1>
<p class="lead" style="max-width:44rem">Practical guides for anyone living in Ireland or planning a move here, built from official and open data. Each one shows where its numbers come from and when they were last updated.</p>

{% for group in page.groups %}<section class="ig" aria-labelledby="ig-{{ forloop.index }}">
  <h2 id="ig-{{ forloop.index }}">{{ group.name }}</h2>
  <ul class="hm-list">
    {%- for g in group.guides %}{% assign live = site.html_pages | concat: site.posts | where: "url", g.url | first %}{% if g.needs_review %}{% include stamps-live.html %}{% unless stamps_live %}{% assign live = nil %}{% endunless %}{% endif %}{% if live %}
    {%- case g.fig %}{% when "cost" %}{% assign f = f_cost %}{% when "rent" %}{% assign f = f_rent %}{% when "credit" %}{% assign f = f_credit %}{% when "wage" %}{% assign f = f_wage %}{% when "parking" %}{% assign f = f_parking %}{% when "bikes" %}{% assign f = f_bikes %}{% when "permits" %}{% assign f = f_permits %}{% else %}{% assign f = "" %}{% endcase %}{% assign f = f | split: "|" %}
    <li><div><h3><a href="{{ g.url | relative_url }}">{{ g.name }}</a></h3><p>{{ g.text }}</p>
      {%- if g.links %}<p class="wk-links">{% for l in g.links %}<a href="{{ l.url | relative_url }}">{{ l.label }}</a> {% endfor %}</p>{% endif %}</div>
      {%- if f.size == 3 %}<p class="hm-figure"><b{% if g.fig == "cost" %} data-closes="{% for x in K.lists.open %}{{ K.schemes[x].until_ms }} {% endfor %}"{% endif %}>{{ f[0] }}</b> <span>{{ f[1] }}</span><span class="ig-date">Updated <time datetime="{{ f[2] | date: "%Y-%m-%d" }}">{{ f[2] | date: "%-d %b %Y" }}</time></span></p>{% endif %}</li>
    {%- endif %}{% endfor %}
  </ul>
</section>
{% endfor %}
<section class="ig" aria-labelledby="ig-how">
  <h2 id="ig-how">How the data is kept current</h2>
  <ul class="ig-how">
    <li><b>Cost Rental</b> a daily check of the official pages</li>
    <li><b>Rents</b> a weekly check for new official figures</li>
    <li><b>Free parking</b> a weekly refresh from OpenStreetMap</li>
    <li><b>Dublin Bikes</b> a reading every 15 minutes, and new statistics each month</li>
    <li><b>Employment permits</b> a check for new official files four times a month</li>
    <li><b>Immigration stamps</b> a weekly check of the links, and a monthly check that the official wording hasn't changed</li>
  </ul>
  <p>These checks run by themselves. When one fails, it opens a public issue that says what broke. I'm Malav Naik, a Data &amp; GenAI Engineer in Dublin: see <a href="{{ '/work/' | relative_url }}">how I build these</a>, or <a href="{{ '/contact/' | relative_url }}">tell me about an error</a>.</p>
</section>
<script>
// A scheme can close between two site rebuilds: count the ones still accepting now, the closing moment included, as /cost-rental/ does.
(function () {
  var b = document.querySelector("[data-closes]"); if (!b) return;
  var n = b.dataset.closes.trim().split(/\s+/).filter(function (t) { return t && +t >= Date.now(); }).length;
  b.textContent = n; b.nextElementSibling.textContent = (n === 1 ? "scheme" : "schemes") + " accepting applications";
})();
</script>
