---
layout: default
title: "Privacy"
permalink: /privacy/
description: "Privacy notice for malavnaik.com: no cookies, no accounts and no forms. Cookie-free visit counting, tools that run only in your browser, and how the alerts work."
---

# Privacy

<p class="lead">This site has no accounts, no sign-up forms and no cookies. The tools run in your browser, and what you type into them never leaves your device.</p>
<p class="small muted">Updated 24 December 2026 · Run by {{ site.data.identity.name | default: "Malav Naik" }}, Dublin, Ireland · <a href="mailto:{{ site.data.identity.email }}">{{ site.data.identity.email }}</a></p>

## Visit counting

The site counts visits with [GoatCounter](https://www.goatcounter.com/), which uses no cookies. It records which pages are visited, how people arrived, and how often the app links on the home page are clicked, so I can see what's useful. GoatCounter says the IP address and browser details it uses to tell one visit from the next are kept only in memory for a few hours and "never stored to the database or disk". There is no advertising or tracking across other sites.

## The tools

- **Cost Rental eligibility checker, rent calculators:** the sums happen in your browser. Your income, household details and answers are not sent to this site or anyone else.
- **Employment permits, employer search:** the list of names is downloaded and searched in your browser. What you type is not sent to this site or anyone else.
- **What the Cost Rental pages keep in your browser:** the checker remembers your answers in your own browser's storage for 90 days, so they're still there when you come back, and the scheme list reads them there to mark which schemes fit you. Your apply-checklist ticks, and the county, size, availability and order you pick on the scheme list, are kept the same way. Those list choices also show in the page address (such as "?county=Cork"), so you can share or bookmark them; your checker answers don't. "Clear my answers" or "Forget my answers" deletes them; so does clearing this site's data in your browser. "Copy link to this result" makes a link with your answers after "#", for you to keep or share. Browsers never send that part of a link to a website, and when the link is opened the page reads the answers and removes them from the address straight away. Anyone you send the link to can see those answers.
- **Free parking map, "near me":** your location is used only after you tap the button and only inside your browser, to sort the list. Your exact position is never sent or stored, and the finder works without it. If you also open the map, its pictures come from OpenStreetMap, which then sees your IP address and the area shown, so roughly where you are looking. The map asks before it loads the first time, and your browser remembers that you said yes until you choose "List" again.

## Alerts

New Cost Rental schemes are announced in an RSS feed, which needs no sign-up. This site holds no list of followers.{% if site.data.cost_rental.alerts.telegram != "" %} They also go out on a public Telegram channel. If you follow it, Telegram holds that under its own privacy policy, and you can stop following at any time in the app.{% endif %}

## Other services some pages use

Like any website, these receive your IP address when your browser loads something from them:

- **Hosting:** GitHub Pages and Cloudflare deliver and protect the site.
- **Visit statistics from Cloudflare:** Cloudflare also adds its Web Analytics script (from static.cloudflareinsights.com) to every page.
- **Launch badge:** the "Established online" badge at the bottom of every page is a picture loaded from websitelaunches.com.
- **Pipeline status:** the home page asks GitHub when the Dublin bikes data collector last ran.
- **SQL console:** its query engine (DuckDB) loads from jsDelivr, and its file reader from DuckDB (extensions.duckdb.org), when you run a query or open a link to a shared query.
- **Automatic translation:** if you choose Gujarati or Hindi on a page that says "Automatic, by Google", Google Translate opens a copy of the page, so Google sees your visit under its own privacy policy. The pages under /gu/ and /hi/ are this site's own.
- **Map images:** OpenStreetMap, only when you open a map.
- **Videos:** YouTube's privacy-enhanced mode, loaded when you scroll to a video.
- **Live data:** Hugging Face, on the Dublin Bikes and data project pages.

## Email

If you email me, I use your message only to reply, and I don't add you to any list.

## Your rights

You can ask what information I hold about you (from this site, that is normally none) and ask for it to be deleted, by emailing the address above. You can also complain to Ireland's [Data Protection Commission](https://www.dataprotection.ie/).

