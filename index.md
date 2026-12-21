---
layout: default
# Same as identity.json "title" (checked by scripts/check_identity.py); makes the home page title exactly that.
title: "Malav Naik | Data & GenAI Engineer | Dublin, Ireland"
wide: true
body_class: hm-page   # home page design: fonts and colours scoped to .hm-page in assets/site.css
theme: light          # this design has no dark version: the page always loads light and hides the theme button
description: "Malav Naik, Data & GenAI Engineer in Dublin, Ireland: tested data pipelines with dbt and DuckDB, GenAI and AI automation, and writing on data engineering and trust & safety."
---
{%- comment -%}
  Home page, editorial design (Dec 2026, docs/redesign/DESIGN-BRIEF.md). Order: hero → measured results → selected work
  (one large showcase, two mirrored rows, a compact list) → how I build → experience → writing and Labs. The dark footer
  is the contact section. Charts are drawn from the data files by scripts/make_art.mjs at each deploy (assets/art/).
  Keep: `<b>N</b> <span class="k">automatic data tests` (read by scripts/site_health.py), the ids #work #live-map
  #journey #toolkit (linked from elsewhere), and data-sky-root around the bike map (assets/islands/hero-map.js, sky.js).
{%- endcomment -%}
{%- assign id = site.data.identity -%}{%- assign lab = site.data.automation -%}{%- assign tests = site.data.pipeline.tests_total -%}
{%- assign n_sources = site.data.india_eu_trade.sources.sources | size -%}

<section class="hm-hero" aria-labelledby="hero-title">
  <div class="hm-hero-copy">
    <p class="hm-k">{{ id.job_title | escape }} · {{ id.location.city }}, {{ id.location.country }}</p>
    <h1 id="hero-title">I turn raw data into systems that <em>prove</em> they work.</h1>
    <p class="hm-lede">About 10 years in data, from SSIS pipelines and an Azure SQL migration at S&amp;P Global Market Intelligence to dbt, DuckDB and LLM tools today. Every project below shows its code and how it was measured.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="#work">See selected work</a> <a class="btn" href="{{ '/resume/' | relative_url }}">Résumé</a> <a class="hm-mail" href="mailto:{{ id.email }}">{{ id.email }}</a></p>
    <p class="hm-open">{{ id.open_to | escape }}</p>
  </div>
  <figure class="hm-fig hm-hero-fig">
    <picture><source media="(max-width: 700px)" srcset="{{ '/assets/art/signal-m.svg' | relative_url }}"><img src="{{ '/assets/art/signal.svg' | relative_url }}" width="640" height="440" alt="Dublinbikes station readings, placed at their real positions, pass through a validation line and become an ordered table, one cell per station."></picture>
    <figcaption>Fig. 1 · The Engineering Signal. {{ site.data.sky.stations | size }} real Dublinbikes stations, scattered as collected, checked, then modelled into one ranked table.</figcaption>
  </figure>
</section>

{%- comment -%} Four standing facts. Opening one shows its receipt (dataset, file, test) from the Receipts table in docs/METRIC_SOURCES.md. {%- endcomment %}
<ul class="hm-ledger proof" aria-label="Measured results">
  <li><details class="receipt"><summary><b>0.957</b> <span class="k">ROC-AUC, content moderation model</span><span class="hm-how">How it was measured</span></summary>{% include receipt.html key="rocauc" url="/projects/moderation-classifier/" %}</details></li>
  <li><details class="receipt"><summary><b>84%</b> <span class="k">top-3 hit rate, Ask the EU Digital Services Act</span><span class="hm-how">How it was measured</span></summary>{% include receipt.html key="dsa" url="/projects/ask-the-dsa/" %}</details></li>
  <li><details class="receipt"><summary><b>{{ tests }}</b> <span class="k">automatic data tests on every pipeline run</span><span class="hm-how">How it was measured</span></summary>{% include receipt.html key="tests" url="/projects/dublin-bikes-pipeline/" %}</details></li>
  <li><details class="receipt"><summary><b class="hm-status" data-pipeline><span class="dot" aria-hidden="true"></span><span class="status">runs every 15 min</span></b> <span class="k">Dublin bikes data pipeline</span><span class="hm-how">How it is checked</span></summary>{% include receipt.html key="pipeline" url="/projects/dublin-bikes-pipeline/" %}</details></li>
</ul>

<section id="work" class="hm-work-head" aria-labelledby="work-title">
  <h2 id="work-title">Selected work</h2>
  <p class="hm-k">Each project with its evidence</p>
</section>

<article class="hm-feature" aria-labelledby="p1">
  <div class="hm-feature-copy">
    <p class="hm-k">01 · Data engineering · <span data-pipeline><span class="dot" aria-hidden="true"></span><span class="status">runs every 15 min</span></span></p>
    <h3 id="p1"><a href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}">Dublin bikes + weather data pipeline</a></h3>
    <dl class="hm-facts">
      <dt>Problem</dt><dd>The Dublinbikes feed only shows right now; questions about weather and time of day need history that can be trusted.</dd>
      <dt>Solution</dt><dd>Collects every station every 15 minutes, models it with dbt on DuckDB into a tested star schema, and publishes it as Parquet on Hugging Face.</dd>
      <dt>Stack</dt><dd class="hm-mono">Python · GitHub Actions · dbt · DuckDB · Parquet · GBFS · Met Éireann</dd>
      <dt>Evidence</dt><dd>{{ tests }} automatic data tests on every run · €0 a month</dd>
    </dl>
    <p class="hm-actions"><a class="btn btn-accent" href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}#sql">Run SQL in your browser</a> <a class="btn" href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}">Case study</a></p>
  </div>
  <figure class="hm-map" data-sky-root>
    <div class="sky" aria-hidden="true"><canvas class="sky-map" data-sky-map></canvas><p class="sky-tip" hidden></p>
      {%- comment -%} Map labels: placed by assets/islands/hero-map.js; words here so Google Translate translates them. {%- endcomment %}
      <span class="sky-place" data-place="liffey" hidden>Liffey</span><span class="sky-place" data-place="phoenix_park" hidden>Phoenix Park</span><span class="sky-place" data-place="docklands" hidden>Docklands</span><span class="sky-place" data-place="dublin_bay" hidden>Dublin Bay</span><span class="sky-place" data-place="grand_canal" hidden>Grand Canal</span></div>
    {% include sky-bar.html %}
  </figure>
</article>

<div class="hm-wrap">
  <article class="hm-split" aria-labelledby="p2">
    <figure class="hm-fig hm-split-fig">
      <picture><source media="(max-width: 700px)" srcset="{{ '/assets/art/moderation-m.svg' | relative_url }}"><img src="{{ '/assets/art/moderation.svg' | relative_url }}" width="720" height="400" loading="lazy" alt="Line chart: as the flag threshold rises, recall falls and precision rises; at the chosen review threshold of 0.22, precision is 54.3% and recall 79.7%."></picture>
      <figcaption>Fig. 2 · Evaluation, not a prediction: how precision and recall trade off as the flag line moves. From the published test results.</figcaption>
    </figure>
    <div class="hm-split-copy">
      <p class="hm-k">02 · Trust &amp; safety ML</p>
      <h3 id="p2"><a href="{{ '/projects/moderation-classifier/' | relative_url }}">Content moderation classifier + fairness check</a></h3>
      <p>A single accuracy number can't say where to draw the line, how much lands on human reviewers, or whether a model is fair. This DistilBERT model, trained on 1.8 million public comments, comes with review thresholds and false-flag rates by identity group.</p>
      <p class="hm-mono">Python · PyTorch · DistilBERT · ONNX · transformers.js</p>
      <p class="hm-more"><a href="{{ '/labs/' | relative_url }}#lab-moderation">Move the threshold yourself in Labs →</a> <a href="{{ '/projects/moderation-classifier/' | relative_url }}">Case study</a></p>
    </div>
  </article>

  <article class="hm-split hm-split-flip" aria-labelledby="p3">
    <div class="hm-split-copy">
      <p class="hm-k">03 · Search &amp; retrieval</p>
      <h3 id="p3"><a href="{{ '/projects/ask-the-dsa/' | relative_url }}">Ask the EU Digital Services Act</a></h3>
      <p>People ask in everyday words; the law uses its own terms across 93 articles. Type a question and get the articles that answer it, quoted and linked. It only quotes the law and never writes answers of its own.</p>
      <p class="hm-mono">Python · BM25 · sentence-transformers · transformers.js</p>
      <p class="hm-more"><a href="{{ '/labs/' | relative_url }}#lab-dsa">Ask it a question in Labs →</a> <a href="{{ '/projects/ask-the-dsa/' | relative_url }}">Case study</a></p>
    </div>
    <figure class="hm-fig hm-split-fig">
      <picture><source media="(max-width: 700px)" srcset="{{ '/assets/art/dsa-m.svg' | relative_url }}"><img src="{{ '/assets/art/dsa.svg' | relative_url }}" width="720" height="360" loading="lazy" alt="The 93 articles of the Digital Services Act; for a test question about very large online platforms, semantic search returned articles 33, 19 and 92, in that order."></picture>
      <figcaption>Fig. 3 · A real test question and the three articles semantic search returned. Tested on 25 questions: the right article was in the top 3 for 21.</figcaption>
    </figure>
  </article>

  <section class="hm-list-wrap" aria-labelledby="more-title">
    <div>
      <h3 id="more-title" class="hm-k">More projects</h3>
      <ol class="hm-list">
        <li><span class="hm-n">04</span><div><a href="{{ '/projects/skillbot/' | relative_url }}">SkillBot: from job title to the skills it needs</a><p>My MSc project, rebuilt and tested on 1,167 real job ads.</p></div><span class="hm-m">48% skill match</span></li>
        <li><span class="hm-n">05</span><div><a href="{{ '/projects/blog-automation-bot/' | relative_url }}">Automation Lab: publishing with a human check</a><p>Nothing goes public under my name until I approve it on my phone.</p></div><span class="hm-m">{{ lab.posts_published }} posts published</span></li>
        <li><span class="hm-n">06</span><div><a href="{{ '/rent/' | relative_url }}">Irish Rent Reality Check</a><p>Official rents since 2008, cleaned, checked and refreshed every week.</p></div><span class="hm-m">437 places</span></li>
        <li><span class="hm-n">07</span><div><a href="{{ '/india-eu-trade/' | relative_url }}">India–EU Trade Deal guide + Lead Finder</a><p>Official duty figures by sector, and a 3-tap finder for partners.</p></div><span class="hm-m">{{ n_sources }} sources</span></li>
      </ol>
      <p class="hm-more"><a href="{{ '/work/' | relative_url }}">All projects, apps and games →</a></p>
    </div>
    <figure class="hm-fig hm-rent-fig">
      <img src="{{ '/assets/art/rent-m.svg' | relative_url }}" width="360" height="578" loading="lazy" alt="Bar chart of new rent as a share of typical take-home pay in each of 26 counties; Dublin is highest.">
      <figcaption>Fig. 4 · From project 06. Source and date are part of the chart.</figcaption>
    </figure>
  </section>
</div>

<section class="hm-method" aria-labelledby="method-title">
  <div class="hm-wrap">
    <p class="hm-k">How I build</p>
    <h2 id="method-title">Six steps, the same every time.</h2>
    <ol>
      <li><span class="hm-k">01 →</span><h3>Data</h3><p>Collect it raw and append-only. Dublinbikes and Met Éireann, every 15 minutes.</p></li>
      <li><span class="hm-k">02 →</span><h3>Validation</h3><p>Test before trusting: {{ tests }} dbt checks run on every load.</p></li>
      <li><span class="hm-k">03 →</span><h3>Transformation</h3><p>Model it for questions: a star schema in DuckDB, published as Parquet.</p></li>
      <li><span class="hm-k">04 →</span><h3>Intelligence</h3><p>Add models only where they're measured: DistilBERT, semantic search.</p></li>
      <li><span class="hm-k">05 →</span><h3>Automation</h3><p>Run it on a schedule, with a human approval step where it matters.</p></li>
      <li><span class="hm-k">06 ↺</span><h3>Monitoring</h3><p>When something breaks, a GitHub Issue says what and how to fix it.</p></li>
    </ol>
  </div>
</section>

<section class="hm-about hm-wrap" id="journey" aria-labelledby="journey-title">
  <figure class="hm-portrait">
    <img src="{{ '/images/malav-naik-portrait.jpg' | relative_url }}" alt="Malav Naik in a navy suit outside the Convention Centre Dublin" width="480" height="480" loading="lazy" decoding="async">
    <figcaption>Dublin, Ireland</figcaption>
  </figure>
  <div>
    <p class="hm-k">From Surat to Dublin</p>
    <h2 id="journey-title">Ten years, two countries, one thread: data.</h2>
    <p class="hm-lede">I like problems where the data is messy and the answer has to be checkable. Today I work on platform integrity escalations; in my own time I build the tested, public projects above.</p>
    <dl class="hm-cv">
      {%- assign steps = site.data.journey | reverse -%}
      {%- for s in steps %}
      <div><dt>{{ s.when }}</dt><dd><b>{{ s.title }}</b>, {{ s.where | split: "," | first }}{% if s.text %}<span>{{ s.text }}</span>{% endif %}</dd></div>
      {%- endfor %}
    </dl>
    <dl class="hm-tools" id="toolkit" aria-label="Tools I've used in real projects">
      {%- for area in site.data.toolkit %}
      <div><dt>{{ area.name }}</dt><dd>{{ area.tools | join: " · " }}</dd></div>
      {%- endfor %}
    </dl>
  </div>
</section>

<section class="hm-writing" aria-labelledby="writing-title">
  <div class="hm-wrap hm-writing-grid">
    <div>
      <p class="hm-k">Writing</p>
      <h2 id="writing-title">Notes from the build.</h2>
      {%- assign lead = site.posts | first %}
      <a class="hm-lead" href="{{ lead.url | relative_url }}"><span class="hm-k">{{ lead.date | date: "%-d %b %Y" }}</span><span class="hm-lead-t">{{ lead.title }}</span></a>
      <ul class="hm-posts">
        {%- for post in site.posts offset: 1 limit: 4 %}
        <li><a href="{{ post.url | relative_url }}"><span class="hm-k">{{ post.date | date: "%-d %b %Y" }}</span><span>{{ post.title }}</span></a></li>
        {%- endfor %}
      </ul>
      <p class="hm-more"><a href="{{ '/writing/' | relative_url }}">All writing →</a></p>
    </div>
    <aside class="hm-labs" aria-labelledby="labs-title">
      <p class="hm-k">Labs · runs in your browser</p>
      <h2 id="labs-title">Experiments</h2>
      <ul>
        <li><a href="{{ '/labs/' | relative_url }}#lab-moderation">Content moderation: where to draw the line</a></li>
        <li><a href="{{ '/labs/' | relative_url }}#lab-dsa">Keyword vs vector search on the DSA</a></li>
        <li><a href="{{ '/labs/' | relative_url }}#lab-sql">Query the bikes pipeline's tables with SQL</a></li>
      </ul>
      <p>Living in Ireland or planning a move? Free <a href="{{ '/ireland-guides/' | relative_url }}">Ireland Guides</a>: rents in every county, Dublin Bikes statistics and immigration stamps. Trading between India and Europe? The <a href="{{ '/india-eu-trade/' | relative_url }}">India–EU Trade Deal guide and Lead Finder</a>.</p>
    </aside>
  </div>
</section>
