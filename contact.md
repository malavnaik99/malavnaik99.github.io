---
layout: default
title: Contact
permalink: /contact/
description: "How to contact Malav Naik, a Data & GenAI Engineer in Dublin, Ireland, about data pipelines, GenAI, AI automation or trust & safety work."
---
# Contact

{%- assign id = site.data.identity %}{% assign linkedin = id.profiles | where: "name", "LinkedIn" | first %}
Email me at **[{{ id.email }}](mailto:{{ id.email }})** or send a message on [LinkedIn]({{ linkedin.url }}). I read every message and usually reply within a few days.

{{ id.open_to }} My [résumé]({{ '/resume/' | relative_url }}) has the details.

You can also find me here:

<ul>{% include profile-links.html %}</ul>
