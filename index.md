---
layout: default
# Same as identity.json "title" (checked by scripts/check_identity.py); makes the home page title exactly that.
title: "Malav Naik | Data & GenAI Engineer | Dublin, Ireland"
wide: true
body_class: hm-page   # home page design: fonts and colours scoped to .hm-page in assets/site.css
description: "Malav Naik, Data & GenAI Engineer in Dublin, Ireland: tested data pipelines with dbt and DuckDB, GenAI and AI automation, and writing on data engineering and trust & safety."
---
{%- comment -%}
  Home page (Phase 2, Dec 2026; why each section is where it is: docs/redesign/HOME-PAGE.md). Order: hero with the threshold
  field → measured results → three main projects → three more → career → method → Labs → writing → public tools → contact.
  The bigger graphics are in _includes/home/; their numbers come from data files, so nothing here is typed twice.
  Keep: `<b>N</b> <span class="k">automatic data tests` (read by scripts/site_health.py), the ids #work #live-map
  #journey #toolkit (linked from elsewhere), and data-sky-root around the bike map (assets/islands/hero-map.js, sky.js).
{%- endcomment -%}
{%- assign id = site.data.identity -%}{%- assign home = site.data.home -%}{%- assign groups = site.data.moderation_groups -%}{%- assign tests = site.data.pipeline.tests_total -%}
{%- assign linkedin = id.profiles | where: "name", "LinkedIn" | first -%}
{%- assign mod = site.projects | where: "url", "/projects/moderation-classifier/" | first -%}
{%- assign bikes = site.projects | where: "url", "/projects/dublin-bikes-pipeline/" | first -%}
{%- assign dsa = site.projects | where: "url", "/projects/ask-the-dsa/" | first -%}

<section class="hm-hero" aria-labelledby="hero-title">
  <div>
    <p class="hm-id"><b>{{ id.job_title | escape }}</b> in {{ id.location.city }}, {{ id.location.country }}</p>
    <h1 id="hero-title">I build data pipelines and GenAI systems, and prove they work.</h1>
    <p class="hm-lede">About 10 years in data, from ETL at S&amp;P Global Market Intelligence to dbt, DuckDB and LLM tools today. The three main projects link to their code and show how they were measured.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="#work">See selected work</a> <a class="btn" href="{{ '/resume/' | relative_url }}">Résumé</a></p>
    <p class="hm-open">{{ id.open_to | escape }} <a href="mailto:{{ id.email }}">{{ id.email }}</a></p>
  </div>
  {% include home/field.html %}
</section>

<section class="hm-sec hm-ruled hm-results" aria-label="Measured results">
  {% include home/proof.html %}
</section>

<section id="work" class="hm-sec hm-ruled hm-work" aria-labelledby="work-title">
  <h2 id="work-title">Selected work</h2>
  <article class="hm-mod" aria-labelledby="p1">
    <div class="hm-copy">
      <h3 id="p1">A strong score that hid an uneven model</h3>
      <p>My content moderation classifier ranks comments well ({{ home.auc }}). Then I checked who it gets wrong. Harmless comments that mention some groups are flagged almost four times as often as average.</p>
      <dl class="hm-facts">
        <div><dt>Problem</dt><dd>One accuracy number can't say where to draw the line, or whether a model is fair.</dd></div>
        <div><dt>Built</dt><dd>DistilBERT trained on public comments (1.8 million in all), with two flagging policies and a false-flag check for each group.</dd></div>
        <div><dt>Result</dt><dd>Harmless comments wrongly flagged fell from {{ groups.all.baseline }}% to {{ groups.all.model }}%. The gap between groups shrank but did not close.</dd></div>
        <div><dt>Stack</dt><dd>Python, PyTorch, DistilBERT, scikit-learn, ONNX, transformers.js</dd></div>
      </dl>
      <p class="hm-links"><a href="{{ mod.url | relative_url }}">Read the case study</a> <a href="{{ '/labs/' | relative_url }}#lab-moderation">Try it in Labs</a> <a href="{{ mod.code_url }}">Code</a></p>
    </div>
    {% include home/groups.html %}
  </article>
</section>

<article class="hm-ink hm-bikes" data-sky-root aria-labelledby="p2">
  <div class="hm-stage">
    <div class="sky" aria-hidden="true"><canvas class="sky-map" data-sky-map></canvas><p class="sky-tip" hidden></p>
      {%- comment -%} Map labels: placed by assets/islands/hero-map.js; words here so Google Translate translates them. {%- endcomment %}
      <span class="sky-place" data-place="liffey" hidden>Liffey</span><span class="sky-place" data-place="phoenix_park" hidden>Phoenix Park</span><span class="sky-place" data-place="docklands" hidden>Docklands</span><span class="sky-place" data-place="dublin_bay" hidden>Dublin Bay</span><span class="sky-place" data-place="grand_canal" hidden>Grand Canal</span></div>
    <div class="hm-copy">
      <p class="hm-status" data-pipeline><span class="dot" aria-hidden="true"></span><span class="status">runs every 15 min</span></p>
      <h3 id="p2">Dublin's bikes, every 15 minutes, for €0 a month</h3>
      <p>The city's feed only shows the present. This pipeline keeps the history, tests it, and publishes it as open data anyone can query.</p>
      <p class="hm-stack">Python, GitHub Actions, dbt, DuckDB, Parquet, Hugging Face</p>
      <p class="hm-actions"><a class="btn btn-accent" href="{{ bikes.url | relative_url }}#sql">Query it with SQL</a> <a class="btn" href="{{ bikes.url | relative_url }}">Case study</a> <a class="hm-plain" href="{{ bikes.code_url }}">Code</a></p>
    </div>
  </div>
  {% include sky-bar.html %}
  <ol class="hm-flow">
    <li><b>Two live feeds</b>Dublinbikes stations and Met Éireann weather</li>
    <li><b>Raw snapshots</b>Saved as Parquet, never overwritten</li>
    <li><b>{{ tests }} tests</b>Keys, links, freshness, volume</li>
    <li><b>Star schema</b>Modelled with dbt in DuckDB</li>
    <li><b>Open data</b>Published on Hugging Face</li>
  </ol>
</article>

<article class="hm-sec hm-paper hm-law" aria-labelledby="p3">
  <div class="hm-law-head">
    <p class="hm-quote">“{{ home.dsa.q | escape }}”</p>
    <div><h3 id="p3">Ask the EU Digital Services Act</h3><p>People ask in everyday words. The law answers in its own, across 93 articles.</p></div>
  </div>
  {% include home/law.html %}
  <div class="hm-law-body">
    <div>
      <p class="hm-answer">Article {{ home.dsa.articles[0] }}, {{ home.dsa.title | escape }}</p>
      <p>“Providers of online platforms shall not design, organise or operate their online interfaces in a way that deceives or manipulates the recipients of their service…”</p>
      <p class="hm-note">Meaning-based search put this article first. Keyword search missed it. The tool only quotes the law; it never writes its own answers.</p>
      <p class="hm-links"><a href="{{ dsa.url | relative_url }}">Read the case study</a> <a href="{{ '/labs/' | relative_url }}#lab-dsa">Compare both in Labs</a> <a href="{{ dsa.code_url }}">Code</a></p>
    </div>
    <div class="hm-compare">
      {%- assign rows = "vector|Meaning-based search,keyword|Keyword search" | split: "," %}
      {%- for row in rows %}{% assign r = row | split: "|" %}{% assign k = r[0] %}{% assign s = home.dsa[k] %}
      <div class="{{ k }}"><span>{{ r[1] }}</span><b>{{ s.hits }} of {{ home.dsa.n }}</b><span class="hm-squares" aria-hidden="true">{% for x in s.rows %}<i{% if x == 1 %} class="y"{% endif %}></i>{% endfor %}</span></div>
      {%- endfor %}
      <p class="hm-note">Each square is one test question, in the same order on both rows. Filled means the right article was in the top three. In the strip above, the two stronger grey blocks are the second and third results.</p>
      <p class="hm-stack">Python, BM25, sentence-transformers, transformers.js</p>
    </div>
  </div>
</article>

<section class="hm-sec hm-more" aria-labelledby="more-title">
  <div><h2 id="more-title" class="hm-h3">Three more worth a look</h2><p class="hm-links"><a href="{{ '/work/' | relative_url }}">See all {{ site.projects | size }} projects</a></p></div>
  <ul class="hm-list">
    <li><div><h3><a href="{{ '/projects/skillbot/' | relative_url }}">SkillBot</a></h3><p>Type a job title, get the skills real ads ask for. My MSc project, rebuilt to run free in the browser.</p></div><p class="hm-figure"><b>48%</b> of suggestions in the real ad, tested on 1,167 ads</p></li>
    <li><div><h3><a href="{{ '/projects/blog-automation-bot/' | relative_url }}">Automation Lab</a></h3><p>A bot that publishes my writing to my blog, DEV and LinkedIn every Monday, and only what I have fact-checked and approved.</p></div><p class="hm-figure"><b>{{ site.data.automation.posts_published }}</b> posts published, each approved first</p></li>
    <li><div><h3><a href="{{ '/projects/irish-rents/' | relative_url }}">Irish rents, 2008 to 2025</a></h3><p>The official rent table, cleaned into one open dataset. The site checks for new figures every week.</p></div><p class="hm-figure"><b>201,912</b> rents for 437 places</p></li>
  </ul>
</section>

<section id="journey" class="hm-sec hm-ruled hm-journey" aria-labelledby="journey-title">
  <img src="{{ '/images/malav-naik-portrait.jpg' | relative_url }}" alt="Malav Naik in a navy suit outside the Convention Centre Dublin" width="480" height="480" loading="lazy" decoding="async">
  <div>
    <h2 id="journey-title">Ten years, two countries, one thread: data</h2>
    <ol>
      <li class="own"><p class="when">Now <span class="kind">Independent projects</span></p><div><h3>Data and GenAI systems, in my own time</h3><p>The projects above, built outside my job, with public code and published results.</p></div></li>
      {%- assign steps = site.data.journey | reverse -%}
      {%- for s in steps %}
      <li class="{{ s.type }}"><p class="when">{{ s.when }} <span class="kind">{% if s.type == "study" %}Education{% else %}Employment{% endif %}</span></p><div><h3>{{ s.title | escape }}, {{ s.where | split: "," | first | escape }}</h3><p>{{ s.text }}</p></div></li>
      {%- endfor %}
    </ol>
    <p class="hm-links" id="toolkit"><a href="{{ '/resume/' | relative_url }}">Full résumé</a> <a href="{{ '/about/' | relative_url }}">More about me</a> <a href="{{ '/resume/' | relative_url }}#cv-skills">Every tool I've used</a></p>
  </div>
</section>

<section class="hm-sec hm-paper hm-method" aria-labelledby="method-title">
  <h2 id="method-title">Every step has a check to pass</h2>
  <p class="hm-lede">Calling an AI API is the easy part. This is the routine around it, the six steps I work through.</p>
  <ol>
    <li><h3>Data</h3><p>Every reading is saved raw and never overwritten, so the history can always be rebuilt.</p></li>
    <li><h3>Validation</h3><p>{{ tests }} tests run each time the tables are rebuilt: keys, links between them, freshness and volume.</p></li>
    <li><h3>Transformation</h3><p>Raw snapshots become a star schema. Running it twice gives the same answer.</p></li>
    <li><h3>Intelligence</h3><p>A model goes in only if it beats the simple version: {{ home.dsa.vector.pct }}% against {{ home.dsa.keyword.pct }}% for keyword search.</p></li>
    <li><h3>Automation</h3><p>It runs on a schedule, and nothing is published under my name until I have approved it.</p></li>
    <li><h3>Monitoring</h3><p>When something breaks, a GitHub Issue says what broke and how to fix it. Then back to step one.</p></li>
  </ol>
</section>

<section class="hm-ink hm-labs" aria-labelledby="labs-title">
  <img src="{{ '/images/labs/break-rsa-lanka.webp' | relative_url }}" alt="A ten-headed Ravana framed by a fiery arch rises behind a golden temple city at sunset, from the BREAK RSA game" width="1200" height="630" loading="lazy" decoding="async">
  <div class="hm-copy">
    <h2 id="labs-title">Break real encryption in your browser</h2>
    <p>BREAK RSA is a game about prime numbers, from a four-digit lock up to the real 617-digit RSA-2048. Every number is worked out on your device.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="{{ '/labs/rsa/' | relative_url }}">Play BREAK RSA</a> <a class="hm-plain" href="{{ '/labs/' | relative_url }}">All of Labs</a></p>
    <ul>
      <li><a href="{{ '/labs/' | relative_url }}#lab-moderation">Move the moderation threshold<span>See what each group's false flags do as the line moves</span></a></li>
      <li><a href="{{ '/labs/' | relative_url }}#lab-dsa">Keyword against meaning-based search<span>The same {{ home.dsa.n }} questions, side by side</span></a></li>
      <li><a href="{{ '/labs/' | relative_url }}#lab-sql">Query Dublin's bikes with SQL<span>A real DuckDB database, no sign-up</span></a></li>
    </ul>
  </div>
</section>

{%- comment -%} The newest post from each of three series, so this never needs choosing by hand. {%- endcomment %}
<section class="hm-sec hm-writing" aria-labelledby="writing-title">
  <div class="hm-head"><h2 id="writing-title">Notes from the build</h2><p class="hm-links"><a href="{{ '/writing/' | relative_url }}">All writing</a></p></div>
  <div class="hm-articles">
    {%- assign wanted = "genai,data-engineering,trust-safety" | split: "," %}
    {%- for key in wanted %}{% assign post = site.posts | where: "series", key | first %}{% assign series = site.data.series | where: "id", key | first %}{% assign minutes = post.content | number_of_words | divided_by: 200 | at_least: 1 %}
    <article><p class="hm-note">{{ series.name | escape }}, <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: "%-d %b %Y" }}</time>, {{ post.minutes | default: minutes }} min read</p><h3><a href="{{ post.url | relative_url }}">{{ post.title | escape }}</a></h3><p>{{ post.description | escape }}</p></article>
    {%- endfor %}
  </div>
</section>

{%- assign rent = site.data.rent_summary -%}{%- assign counties = rent.counties | sort: "share_pct" | reverse -%}{%- assign top = counties[0].share_pct %}
<section class="hm-sec hm-tools" aria-labelledby="tools-title">
  <h2 id="tools-title">Two tools for everyday questions</h2>
  <div>
    <article class="hm-guides">
      <h3>Ireland Guides</h3>
      <p>Rents in every county, Cost Rental homes open now, free parking and Dublin Bikes, from official and open data.</p>
      <div class="hm-bars">
        <h4 id="bars-title">Average new rent as a share of typical take-home pay</h4>
        <ul aria-labelledby="bars-title">{% for c in counties limit: 5 %}<li><span>{{ c.name }}</span><i style="width:{{ c.share_pct | times: 100 | divided_by: top }}%"></i><b>{{ c.share_pct }}%</b></li>{% endfor %}</ul>
        <p class="hm-note">RTB rents via the CSO, {{ rent.latest_label }}. Five highest counties.</p>
      </div>
      <p class="hm-links"><a href="{{ '/ireland-guides/' | relative_url }}">Open Ireland Guides</a></p>
    </article>
    <article class="hm-trade">
      <img src="{{ '/assets/art/corridor.svg' | relative_url }}" alt="" width="960" height="560" loading="lazy" decoding="async">
      <div>
        <h3>India–EU Trade Deal guide</h3>
        <p>What changes for each sector, and a three-question Lead Finder that points to official places to find partners.</p>
        <p class="hm-links"><a href="{{ '/india-eu-trade/' | relative_url }}">Open the guide</a> <a href="{{ '/india-eu-trade/' | relative_url }}#finder">Try the Lead Finder</a></p>
      </div>
    </article>
  </div>
</section>

<section id="contact" class="hm-sec hm-contact" aria-labelledby="contact-title">
  <h2 id="contact-title">Need someone who checks that it works?</h2>
  <div>
    <p>{{ id.open_to | escape }}</p>
    <a class="hm-mail" href="mailto:{{ id.email }}">{{ id.email }}</a>
    <p class="hm-actions"><a class="btn" href="{{ linkedin.url }}" rel="me">LinkedIn</a> <a class="btn" href="{{ '/resume/' | relative_url }}">Résumé</a></p>
  </div>
</section>
