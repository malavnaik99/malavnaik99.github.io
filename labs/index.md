---
layout: default
title: Labs
permalink: /labs/
wide: true
description: "Three working demos by Malav Naik, Data & GenAI Engineer, that run in your browser: a content moderation threshold, keyword vs vector search over the EU Digital Services Act, and SQL over a tested Dublin bikes pipeline. Plus BREAK RSA, a game about encryption."
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/labs.png, width: 1200, height: 630, alt: "Labs: three sandboxes you can use right here: Real results from my projects, in your browser. By Malav Naik, malavnaik.com" }
---
<p class="label">Labs</p>
<h1>Three questions you can test yourself</h1>
<p class="lead" style="max-width:44rem">Each demo uses real results or data from one of my projects and runs in your browser. <b>Copy link to this view</b> shares exactly what you see.</p>
<ul class="labs-index">
  <li><a href="#lab-moderation">Moderation threshold</a></li>
  <li><a href="#lab-dsa">Keyword or vector search</a></li>
  <li><a href="#lab-sql">SQL on Dublin bikes</a></li>
  <li><a href="#lab-rsa">Game: BREAK RSA</a></li>
</ul>

<section class="lb" aria-labelledby="lab-moderation">
  <h2 id="lab-moderation">How strict should a comment filter be?</h2>
  <dl class="lb-guide">
    <div><dt>Try this</dt><dd>Press <b>auto-action (0.82)</b>, then <b>send to review (0.22)</b>. Watch the percentage for each group.</dd></div>
    <div><dt>What you should see</dt><dd>The strict line makes almost no mistakes, but catches only 37% of toxic comments. The looser one catches 80%, and wrongly flags 35.6% of harmless comments that mention Black people.</dd></div>
  </dl>
  {% include sandbox-moderation.html labs=true %}
  <p class="lb-more"><a href="{{ '/projects/moderation-classifier/' | relative_url }}">Read the case study: content moderation classifier</a></p>
</section>

<section class="lb" aria-labelledby="lab-dsa">
  <h2 id="lab-dsa">Does searching by meaning beat matching words?</h2>
  <dl class="lb-guide">
    <div><dt>Try this</dt><dd>Press <b>deceptive designs</b>, then <b>maximum fine</b>, and compare the two lists.</dd></div>
    <div><dt>What you should see</dt><dd>Search by meaning finds the first answer and misses the second. Matching words does the opposite. Over all 25 questions, meaning wins 21 to 17.</dd></div>
  </dl>
  {% include sandbox-dsa.html labs=true %}
  <p class="lb-more"><a href="{{ '/projects/ask-the-dsa/' | relative_url }}">Read the case study: Ask the EU Digital Services Act</a></p>
</section>

<section class="lb" aria-labelledby="lab-sql">
  <h2 id="lab-sql">When do Dublin’s bikes run low?</h2>
  <dl class="lb-guide">
    <div><dt>Try this</dt><dd>Press <b>Bikes by hour: weekdays vs weekends</b>, or write your own query.</dd></div>
    <div><dt>What you should see</dt><dd>On weekdays the average station has fewest bikes around 8 in the morning. At weekends the dip is smaller and comes around midday.</dd></div>
  </dl>
  {% include sandbox-sql.html labs=true %}
  <p class="lb-more"><a href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}">Read the case study: Dublin bikes data pipeline</a></p>
</section>

<section class="lb" aria-labelledby="lab-built">
  <h2 id="lab-built">How they are built</h2>
  <p class="lb-built">There is no server behind this page. The first two demos show results saved from the real tests, so no model runs while you use them. The third runs a real database, DuckDB, inside your browser. Each demo loads only when you reach it, which keeps the page fast.</p>
</section>

<section class="hm-ink hm-labs lb-game" aria-labelledby="lab-rsa">
  <img src="{{ '/images/labs/break-rsa-lanka.webp' | relative_url }}" alt="A ten-headed Ravana framed by a fiery arch rises behind a golden temple city at sunset, from the BREAK RSA game" width="1200" height="630" loading="lazy" decoding="async">
  <div class="hm-copy">
    <h2 id="lab-rsa">And a game: BREAK RSA</h2>
    <p>Crack real encryption with prime numbers, from a four-digit lock to the real 617-digit RSA-2048. Four modes, including Siege of Lanka, a Ramayana quest in a 3D world. Every number is worked out on your device.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="{{ '/labs/rsa/' | relative_url }}">Play BREAK RSA</a></p>
  </div>
</section>
