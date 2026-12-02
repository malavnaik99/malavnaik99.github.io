---
layout: default
title: Contact
permalink: /contact/
description: "How to contact Malav Naik, a Data & GenAI Engineer in Dublin, Ireland, about data pipelines, GenAI, AI automation or trust & safety work."
---
# Contact

The best way to reach me is a message on [LinkedIn](https://www.linkedin.com/in/malav-naik). I read every message and usually reply within a few days.

You can also find me here:

<ul>{% for p in site.data.identity.profiles %}<li><a href="{{ p.url }}" {% if p.name == "YouTube" %}target="_blank" rel="me noopener" aria-label="Malav Naik on YouTube"{% else %}rel="me"{% endif %}>{{ p.name }}</a></li>{% endfor %}</ul>
