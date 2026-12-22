---
layout: default
title: Writing
permalink: /writing/
redirect_from: /blog/
wide: true
description: "Writing by Malav Naik, a Data & GenAI Engineer in Dublin, on data engineering, generative AI, trust & safety and building a data career."
---
<p class="label">Writing</p>
<h1>Notes on data, GenAI and trust &amp; safety</h1>
<p class="lead" style="max-width:44rem">Browse by series or by <a href="{{ '/blog/topics/' | relative_url }}">tag</a>, or follow via <a href="{{ '/feed.xml' | relative_url }}">RSS</a>.</p>

<section class="ps-start" aria-labelledby="start-here">
  <h2 id="start-here">Start here</h2>
  <ol>
    {%- for x in site.data.writing.start_here %}{% assign p = site.posts | where: "slug", x.post | first %}{% if p %}
    <li><h3><a href="{{ p.url | relative_url }}">{{ p.title }}</a></h3><p>{{ x.why }}</p></li>{% endif %}{% endfor %}
  </ol>
</section>

<h2 class="sr-only">All articles</h2>
<div class="filters" role="group" aria-label="Filter by series">
  <button type="button" class="btn small no-js-hide" data-filter="all" aria-pressed="true">All</button>
  {% for s in site.data.series %}<button type="button" class="btn small no-js-hide" data-filter="{{ s.id }}" aria-pressed="false">{{ s.name }}</button>
  {% endfor %}
</div>
<noscript><p class="small">Series: {% for s in site.data.series %}<a href="{{ '/blog/series/' | append: s.id | append: '/' | relative_url }}">{{ s.name }}</a>{% unless forloop.last %} · {% endunless %}{% endfor %}</p></noscript>

{%- assign years = site.posts | group_by_exp: "p", "p.date | date: '%Y'" %}
{% for y in years %}<section data-year aria-labelledby="y{{ y.name }}">
<h3 class="ps-year" id="y{{ y.name }}">{{ y.name }}</h3>
<ul class="post-list writing-list">
{% for post in y.items %}{% assign s = site.data.series | where: "id", post.series | first %}{% assign minutes = post.content | number_of_words | divided_by: 200 | at_least: 1 %}{% assign minutes = post.minutes | default: minutes %}
  <li data-series="{{ s.id }}"><a href="{{ post.url | relative_url }}"><span class="pd">{{ post.date | date: "%-d %b" }}<br>{{ minutes }} min read</span><span><span class="pt">{{ post.title }}</span><span class="pdesc">{{ post.description }}</span>{% if s %}<span class="tag">{{ s.name }}</span>{% endif %}</span></a></li>
{% endfor %}
</ul></section>
{% endfor %}
