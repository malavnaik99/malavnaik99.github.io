---
layout: default
title: Labs
permalink: /labs/
wide: true
description: "Three sandboxes by Malav Naik, Data & GenAI Engineer, that run in your browser: a content moderation threshold, keyword vs vector search over the EU Digital Services Act, and SQL over a tested Dublin bikes data pipeline."
# Share preview (LinkedIn, X, WhatsApp), made by scripts/make_og_images.py
image: { path: /images/og/labs.png, width: 1200, height: 630, alt: "Labs: three sandboxes you can use right here: Real results from my projects, in your browser. By Malav Naik, malavnaik.com" }
---
<p class="label">Labs</p>
<h1>Three sandboxes you can use right here</h1>
<p class="lead" style="max-width:44rem">Real results from my projects, in your browser. Each sandbox keeps its settings in the page address, so <b>Copy link to this view</b> shares exactly what you see.</p>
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

<section class="lab" aria-labelledby="lab-rsa">
  <h2 id="lab-rsa">Game: BREAK RSA, the encryption challenge</h2>
  <p class="muted">Try to break RSA encryption level by level, from a four-digit number to the real 617-digit RSA-2048. Real maths, measured on your device.</p>
  <p><a class="btn btn-accent" href="{{ '/labs/rsa/' | relative_url }}">Play BREAK RSA</a></p>
</section>
