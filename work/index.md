---
layout: default
title: Work
permalink: /work/
redirect_from: /projects/
wide: true
description: "Projects by Malav Naik, Data & GenAI Engineer: data engineering, GenAI and AI automation, each with the problem, approach, measured result, stack and code."
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/work.png, width: 1200, height: 630, alt: "Projects, with the numbers to back them: Each case study shows the problem, the approach, the measured result, the stack and the code. By Malav Naik, malavnaik.com" }
---
{%- comment -%}
Everything here is read from the _projects/*.md files: to add a project, add one file there (copy an existing one).
Three levels: `visual:` in the front matter makes a flagship (its picture is in _includes/home/), category "apps" makes a tile,
the rest are rows. Drawing: _includes/project-card.html. Filters and links to one project: assets/work.js.
{%- endcomment -%}
{%- assign projects = site.projects | sort: "order" -%}
{%- assign main = projects | where_exp: "p", "p.visual" -%}
{%- assign apps = projects | where: "category", "apps" -%}
{%- assign rows = projects | where_exp: "p", "p.visual == nil" | where_exp: "p", "p.category != 'apps'" -%}
<p class="label">Work</p>
<h1>Projects, with the numbers to back them</h1>
<p class="lead" style="max-width:44rem">Three to read first, then everything else. Each case study shows the problem, the decisions, how it was tested, and where it falls short.</p>

{%- comment -%} Hidden until assets/work.js runs, so the buttons only show when they work. The empty-state words are written by work.js
  too, so search engines never read "No projects of this type yet" as page text. {%- endcomment %}
<div class="pfilter-wrap" hidden>
  <div class="pfilter" role="group" aria-label="Show projects by type">
    {%- assign types = "all|All,pipelines|Pipelines,genai|GenAI,automation|Automation,tools|Tools,apps|Apps & games" | split: "," %}
    {%- for pair in types %}{% assign t = pair | split: "|" %}{% if t[0] == "all" %}{% assign n = projects.size %}{% else %}{% assign n = projects | where: "category", t[0] | size %}{% endif %}
    <button type="button" class="btn small" data-type-filter="{{ t[0] }}" aria-pressed="{% if t[0] == 'all' %}true{% else %}false{% endif %}">{{ t[1] }} <span class="count">{{ n }}<span class="sr-only"> projects</span></span></button>
    {%- endfor %}
    <button type="button" class="btn small pfilter-surprise" data-surprise>Surprise me</button>
  </div>
  <p class="small muted pfilter-hint">Press <kbd>J</kbd> and <kbd>K</kbd> to jump to the next and previous project.</p>
  <p class="small muted" id="pfilter-status" role="status"></p>
  <p class="pfilter-empty" hidden></p>
</div>

<section class="wk pgroup" aria-labelledby="wk-first">
  <h2 id="wk-first" class="sr-only">Read these first</h2>
  {%- for p in main %}
  {% include project-card.html project=p size="main" %}
  {%- endfor %}
</section>

<section class="wk pgroup" aria-labelledby="wk-more">
  <h2 id="wk-more">Also built, and written up</h2>
  <ul class="hm-list wk-rows">
    {%- for p in rows %}{% include project-card.html project=p size="row" %}{% endfor %}
  </ul>
</section>

<section class="wk pgroup" aria-labelledby="wk-apps">
  <h2 id="wk-apps">Android apps and games</h2>
  <p class="muted">Co-developed with Bhoomin Naik, and live on Google Play.</p>
  <ul class="wk-apps">
    {%- for p in apps %}{% include project-card.html project=p size="app" %}{% endfor %}
  </ul>
</section>
{% include testimonials.html %}
<p class="small muted" style="margin-top:2.5rem">Prefer to try things? <a href="{{ '/labs/' | relative_url }}">Labs</a> has the demos that run in your browser, on one page.</p>
<script src="{{ '/assets/work.js' | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
