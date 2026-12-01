---
layout: default
title: Labs
permalink: /labs/
wide: true
description: "Three sandboxes and a game by Malav Naik, Data & GenAI Engineer, that run in your browser: BREAK RSA, a 3D encryption game, plus a content moderation threshold, keyword vs vector search over the EU Digital Services Act, and SQL over a tested Dublin bikes data pipeline."
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/labs.png, width: 1200, height: 630, alt: "Labs: three sandboxes you can use right here: Real results from my projects, in your browser. By Malav Naik, malavnaik.com" }
---
<p class="label">Labs</p>
<h1>Three sandboxes you can use right here</h1>
<p class="lead" style="max-width:44rem">Real results from my projects, in your browser. Each sandbox keeps its settings in the page address, so <b>Copy link to this view</b> shares exactly what you see.</p>
<a class="lab-feature" href="{{ '/labs/rsa/' | relative_url }}">
  <img src="{{ '/images/labs/break-rsa-lanka.jpg' | relative_url }}" width="1200" height="630" alt="A ten-headed Ravana framed by a fiery arch rises behind a golden temple city on an island at sunset, with stepping stones leading across the sea: the Siege of Lanka mode of BREAK RSA" decoding="async">
  <span class="lab-feature-body">
    <span class="label">Featured · Browser game</span>
    <span class="lab-feature-title">BREAK RSA</span>
    <span class="lab-feature-text">Crack real RSA encryption with prime numbers, from a four-digit lock to the real 617-digit RSA-2048. Four modes, including Siege of Lanka: a Ramayana quest in a 3D world built with WebGL. Every number is real, worked out on your device.</span>
    <span class="btn btn-accent">Play BREAK RSA</span>
  </span>
</a>

<ul class="labs-index">
  <li><a href="#sandbox-moderation">Content moderation threshold</a></li>
  <li><a href="#sandbox-dsa">Keyword vs vector search</a></li>
  <li><a href="#sql">SQL on the Dublin bikes pipeline</a></li>
  <li><a href="{{ '/labs/rsa/' | relative_url }}">Game: BREAK RSA</a></li>
</ul>

<section class="lab" aria-labelledby="lab-moderation">
  <h2 id="lab-moderation">Content moderation: where to draw the line</h2>
  <p class="muted">From the <a href="{{ '/projects/moderation-classifier/' | relative_url }}">content moderation classifier case study</a>.</p>
  {% include sandbox-moderation.html %}
</section>

<section class="lab" aria-labelledby="lab-dsa">
  <h2 id="lab-dsa">Ask the EU Digital Services Act: keyword vs vector search</h2>
  <p class="muted">From the <a href="{{ '/projects/ask-the-dsa/' | relative_url }}">Ask the DSA case study</a>.</p>
  {% include sandbox-dsa.html %}
</section>

<section class="lab" aria-labelledby="lab-sql">
  <h2 id="lab-sql">Dublin bikes: query the pipeline's tables</h2>
  <p class="muted">From the <a href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}">Dublin bikes data pipeline case study</a>.</p>
  {% include sandbox-sql.html %}
</section>

