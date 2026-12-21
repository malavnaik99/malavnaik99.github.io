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
Everything on this page is read from the _projects/*.md files: to add a project, add one file there (copy an existing one).
`category` picks its filter, `featured: false` puts it in "Also built". Cards: _includes/project-card.html. Behaviour: assets/work.js.
{%- endcomment -%}
{%- assign projects = site.projects | sort: "order" -%}
{%- assign main = projects | where_exp: "p", "p.featured != false" -%}
{%- assign also = projects | where_exp: "p", "p.featured == false" -%}
{%- assign rents = site.projects | where: "slug", "irish-rents" | first -%}
{%- assign bot = site.projects | where: "slug", "blog-automation-bot" | first -%}
<div class="work-hero">
  <div>
    <p class="label">Work</p>
    <h1>Projects, with the numbers to back them</h1>
    <p class="lead" style="max-width:44rem">Each case study shows the problem, the approach, the measured result, the stack and the code. Sources for every number are on each project page.</p>
  </div>
  {%- comment -%} Icon box: one link per project, read from the _projects files (icon + title). Without JavaScript, with animations
  turned off, or under 768px it's a still grid of links; otherwise assets/icon-tray.js lets visitors drag and throw the icons. {%- endcomment %}
  <nav class="itray" aria-label="Project icons: select one to jump to its project. On larger screens you can also drag and throw them.">
    <ul class="itray-area">
      {%- for p in projects %}{% if p.icon %}
      <li><a href="#{{ p.url | split: '/' | last }}" data-go aria-label="{{ p.title | escape }}" draggable="false"><img src="{{ p.icon | relative_url }}" alt="" width="64" height="64" draggable="false"></a></li>
      {%- endif %}{% endfor %}
    </ul>
    <p class="itray-caption small muted" aria-hidden="true" data-live="grab an icon &amp; throw it">jump to a project</p>
  </nav>
</div>

{%- comment -%} Numbers strip: each number is read from the data, never typed here. work.js counts them up from 0 when they scroll into view. {%- endcomment %}
<ul class="pstrip" aria-label="In numbers">
  <li><b data-count="{{ projects.size }}">{{ projects.size }}</b><span>projects shipped</span></li>
  <li><b data-count="{{ site.data.pipeline.tests_total }}">{{ site.data.pipeline.tests_total }}</b><span>automatic data tests on every pipeline run</span></li>
  <li><b data-count="{{ site.data.automation.posts_published }}">{{ site.data.automation.posts_published }}</b><span>{{ bot.stats.first.label }}</span></li>
  {%- assign r = rents.stats.first %}
  <li><b data-count="{{ r.value | remove: ',' }}">{{ r.value }}</b><span>Irish {{ r.label }}, cleaned into one table</span></li>
</ul>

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

<h2 class="sr-only">Main projects</h2>
<div class="pcards pgroup">
  {%- for p in main %}
  {% include project-card.html project=p %}
  {%- endfor %}
</div>

{%- if also.size > 0 %}
<section class="pgroup" aria-labelledby="also-built">
  <h2 id="also-built" class="pgroup-title">Also built</h2>
  <div class="pminis">
    {%- for p in also %}
    {% include project-card.html project=p compact=true %}
    {%- endfor %}
  </div>
</section>
{%- endif %}
{% include testimonials.html %}
<p class="small muted" style="margin-top:1.5rem">Want all the sandboxes on one page? <a href="{{ '/labs/' | relative_url }}">Labs</a> has the three that run in your browser.</p>
<script src="{{ '/assets/work.js' | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
<script src="{{ '/assets/icon-tray.js' | relative_url }}?v={{ site.time | date: '%s' }}" defer></script>
