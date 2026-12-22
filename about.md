---
layout: default
title: About
permalink: /about/
wide: true
# When this page first went up (git history); ProfilePage dateCreated in _includes/schema.html.
date_created: 2026-10-15
description: "About Malav Naik, a Data & GenAI Engineer in Dublin with 10 years in data across India and Ireland: what he builds, his path to applied AI, how he works, and the roles he is open to."
# "What I can build": each row's figure is the project's first `stats` line, so it can't differ from the case study.
build:
  - what: "Data pipelines that test themselves"
    text: "Collect, test, model and publish on a schedule, with an alert when something goes wrong."
    tools: "Python, SQL, dbt, DuckDB, GitHub Actions"
    project: dublin-bikes-pipeline
  - what: "Search that quotes its source"
    text: "Ask in everyday words and get the original passage back, with a link. Compared with keyword search on the same questions."
    tools: "Python, sentence-transformers, BM25, Hugging Face"
    project: ask-the-dsa
  - what: "Models tested for who they get wrong"
    text: "Fine-tuned, compared with a simple baseline, then checked group by group before choosing where to draw the line."
    tools: "Python, PyTorch, DistilBERT, scikit-learn"
    project: moderation-classifier
  - what: "Automation that waits for approval"
    text: "Bots do the repetitive work: publishing posts, drafting replies. Nothing goes out under my name until I have said yes."
    tools: "Python, Claude API, Gmail and Telegram APIs, GitHub Actions"
    project: blog-automation-bot
    also: gmail-auto-reply
---
<div class="ab-hero">
  <div>
    <p class="label">About</p>
    <h1>I'm Malav Naik. <br>I build data and AI systems you can check</h1>
    <p class="hm-lede">I'm a Data &amp; GenAI Engineer in Dublin, with about 10 years in data across India and Ireland. I built financial data pipelines at S&amp;P Global Market Intelligence. Now I build GenAI tools in my own projects, test them on real data, and publish where they fall short.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="{{ '/resume/' | relative_url }}">Read my résumé</a> <a class="btn" href="mailto:{{ site.data.identity.email }}">Email me</a></p>
  </div>
  <img src="{{ '/images/malav-naik-portrait.jpg' | relative_url }}" alt="Malav Naik in a navy suit outside the Convention Centre Dublin" width="480" height="480" decoding="async">
</div>

<section class="ab-sec" aria-labelledby="build">
  <h2 id="build">What I can build</h2>
  <ul class="hm-list ab-build">
    {%- for b in page.build %}{% assign p = site.projects | where: "slug", b.project | first %}{% assign s = p.stats.first %}
    <li><div><h3>{{ b.what }}</h3><p>{{ b.text }}</p><p class="ab-tools">{{ b.tools }}</p>
      <p class="wk-links"><a href="{{ p.url | relative_url }}">See it: {{ p.title }}</a>{% if b.also %}{% assign q = site.projects | where: "slug", b.also | first %} <a href="{{ q.url | relative_url }}">{{ q.title }}</a>{% endif %}</p></div>
      <p class="hm-figure"><b>{{ s.value | default: site.data.pipeline[s.pipeline] | default: site.data.automation[s.lab] }}</b> {{ s.label }}</p></li>
    {%- endfor %}
  </ul>
  <p>In my jobs I have also worked with SQL Server, SSIS, Azure SQL, Excel and Power BI. The <a href="{{ '/resume/' | relative_url }}#cv-skills">résumé</a> lists every tool.</p>
</section>

<section class="ab-sec" aria-labelledby="journey">
  <h2 id="journey">From reports to applied AI</h2>
  {% include journey.html %}
</section>

<section class="ab-sec" aria-labelledby="how">
  <h2 id="how">How I work</h2>
  <ul class="ab-rules">
    <li><h3>Look behind the average</h3><p>My moderation model scored 0.957 overall. Checked group by group, it wrongly flagged 35.6% of harmless comments that mention Black people, against 9.6% across all groups. <a href="{{ '/projects/moderation-classifier/' | relative_url }}">The numbers</a></p></li>
    <li><h3>Quote, don't generate</h3><p>When the exact words matter, show them. My search tool for the EU Digital Services Act returns the law's own text and never writes an answer. <a href="{{ '/projects/ask-the-dsa/' | relative_url }}">How it works</a></p></li>
    <li><h3>A person approves</h3><p>My Gmail assistant can draft a reply, but only my tap can send it. <a href="{{ '/projects/gmail-auto-reply/' | relative_url }}">Why I built it that way</a></p></li>
    <li><h3>Fail in the open</h3><p>In December my bike pipeline paused itself and about 400 snapshots were lost for good. I published the timeline, the cause and the fix. <a href="{{ '/projects/dublin-bikes-pipeline/' | relative_url }}#what-broke-and-what-changed">What broke</a></p></li>
  </ul>
</section>

<section class="ab-sec hm-ink ab-open" aria-labelledby="looking">
  <h2 id="looking">What I'm looking for</h2>
  <div>
    <p class="hm-lede">{{ site.data.identity.open_to }}</p>
    <p>I want to take a real problem, build a system that works, and measure whether it helped. I'm used to working directly with the business users and non-technical teams who rely on the result.</p>
    <p class="hm-actions"><a class="btn btn-accent" href="mailto:{{ site.data.identity.email }}">{{ site.data.identity.email }}</a> <a class="btn" href="{{ '/work/' | relative_url }}">See all my work</a></p>
  </div>
</section>

<div class="ab-sec ab-two">
  <section aria-labelledby="education">
    <h2 id="education">Education and thesis</h2>
    <ul>
      <li><b>MSc in Data Analytics</b>, National College of Ireland, Dublin (2024–2025)<br>Thesis: <a href="https://norma.ncirl.ie/9439/"><cite>Enhanced Personalized Learning Experiences by Leveraging Knowledge Graphs and Prompt Engineering</cite></a></li>
      <li><b>Bachelor of Computer Applications</b>, Veer Narmad South Gujarat University, India (2015)</li>
    </ul>
  </section>
  <section aria-labelledby="online">
    <h2 id="online">Where to find my work</h2>
    <ul class="ab-links">{% include profile-links.html only="LinkedIn,GitHub,Hugging Face,Kaggle" %}</ul>
    <p>See also <a href="{{ '/now/' | relative_url }}">what I'm doing now</a>.</p>
  </section>
</div>
