---
layout: default
title: About
permalink: /about/
# When this page first went up (git history); ProfilePage dateCreated in _includes/schema.html.
date_created: 2026-10-15
description: "About Malav Naik, a Data & GenAI Engineer in Dublin: 10 years in data across India and Ireland, MSc in Data Analytics from National College of Ireland."
---
# About Malav Naik

<img class="about-photo" src="{{ '/images/malav-naik-portrait.jpg' | relative_url }}" alt="Malav Naik in a navy suit outside the Convention Centre Dublin" width="480" height="480" fetchpriority="high">

I'm Malav Naik, a Data & GenAI Engineer based in Dublin with about 10 years of experience across India and Ireland.

## My story

I finished a Bachelor of Computer Applications in Gujarat in 2015 and started out in SEO keyword research. My first data role was at Bright Info Solutions in Ahmedabad: pulling data with SQL, cleaning it in Excel and Python, and building weekly reports.

From 2019 to 2024 I was a data analyst and ETL developer at S&P Global Market Intelligence. I built SSIS pipelines over multi-million-record financial datasets, designed data models for analytics, and helped migrate on-premise SQL Server to Azure SQL Managed Instance, which cut infrastructure costs by about 25%.

In 2024 I moved to Dublin for an MSc in Data Analytics at National College of Ireland, where I worked on knowledge graphs, prompt engineering and retrieval-augmented generation.

Today I work as an {{ site.data.identity.current_role.public_wording | replace: ".", "" }} on platform integrity, analysing complex escalations with AI-assisted tools.

**{{ site.data.identity.open_to }}** Email me at [{{ site.data.identity.email }}](mailto:{{ site.data.identity.email }}).

## Journey

{% include journey.html %}

## Skills

<ul class="chips">
  <li>SQL &amp; SQL Server</li><li>SSIS / ETL</li><li>Azure SQL</li><li>Python</li><li>Data modelling</li><li>Power BI</li><li>Excel</li>
  <li>Large language models</li><li>RAG</li><li>Knowledge graphs</li><li>Prompt engineering</li><li>GitHub Actions</li><li>Trust &amp; safety analytics</li>
</ul>

## Find me online

My official profiles:

<ul>{% include profile-links.html %}</ul>

## Publications

- *Enhanced Personalized Learning Experiences by Leveraging Knowledge Graphs and Prompt Engineering* – MSc thesis, National College of Ireland, 2025. [Read it in the NCI repository](https://norma.ncirl.ie/9439/).

## Education

- **MSc in Data Analytics**, National College of Ireland, Dublin (2024–2025)
- **Bachelor of Computer Applications**, Gujarat, India (2015)

See also my [work]({{ '/work/' | relative_url }}), [résumé]({{ '/resume/' | relative_url }}) and [what I'm doing now]({{ '/now/' | relative_url }}).
