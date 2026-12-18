---
title: "India–EU Trade Deal: simple guide and Lead Finder"
summary: "The India–EU free trade agreement in plain English, with official duty figures for each sector, and a Lead Finder that points exporters, importers and buyers on both sides to official places to find partners."
problem: "The India–EU trade deal was signed on 16 December 2026, but what it changes, and where to find buyers or suppliers, is spread across long official documents."
approach: "Every fact read on the official European Commission and Government of India pages, kept in four small data files, and built into fast static pages with a 3-tap picker."
result: "A guide and Lead Finder with 27 sources, four pages for each type of trader, and a monthly automatic check of every link and date."
seo_title: "Case Study: Building an India–EU Trade Deal Guide & Lead Finder"
description: "How Data & GenAI Engineer Malav Naik built a free India–EU trade deal guide and Lead Finder: official facts in small data files, automatic checks, 7 KB of JavaScript, and all 336 picker choices tested in every deploy."
order: 5.5
# Project row (home page and /work/)
oneline: "What the India–EU trade deal changes for each sector, and a 3-tap Lead Finder for buyers, suppliers, agents and trade fairs."
icon: /images/icons/india-eu-trade.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/india-eu-trade.png, width: 1200, height: 630, alt: "India–EU Trade Deal: simple guide and Lead Finder: The India–EU trade deal, in plain English. By Malav Naik, malavnaik.com" }
category: tools
meta: "Guide · Lead Finder · Official sources"
tagline: "The India–EU trade deal, <em>in plain English</em>."
stats:
  - { value: "27", label: "official and well-known sources, each with steps" }
  - { value: "11", label: "sectors in the Lead Finder" }
  - { value: "336", label: "picker combinations tested" }
screenshots:
  - { src: /images/projects/india-eu-trade/india-eu-trade-1.webp, width: 212, height: 374, alt: "India–EU Trade Deal guide on a phone: the heading, a one-line summary and the status bar: Signed 16 Dec 2026, EU Parliament vote not set yet, takes effect around summer 2027 (EU target)." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-2.webp, width: 212, height: 374, alt: "A sector card marked Pending: not yet in force, with duty bars: India's duty on EU machinery up to 44% to 0%, aircraft up to 11% to 0%, iron and steel up to 22% to 0%, for almost all products." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-3.webp, width: 212, height: 374, alt: "The Lead Finder with Buyers picked, showing the best 3 matches for an Indian textiles exporter, starting with the Enterprise Europe Network." }
try_url: "/india-eu-trade/"
demo_url: "/india-eu-trade/"   # the "See it live" button on this page
try_label: "Open the guide"
featured: true
code_url: https://github.com/malavnaik99/malavnaik99.github.io/tree/main/india-eu-trade
tech: [JavaScript, Inline SVG, Jekyll, Python, GitHub Actions]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What is the India–EU Trade Deal guide?"
    a: "A free guide on this site that explains the India–EU free trade agreement in plain English, with official duty figures for each sector, and a Lead Finder that points Indian exporters, Indian importers, EU buyers and EU exporters to official places to find partners. [Open the guide](/india-eu-trade/)."
  - q: "Where do the facts come from?"
    a: "Only from official pages: the European Commission's press releases, Q&A and factsheet, and India's Ministry of Commerce factsheet and press release. Every figure on the guide links to its source and shows the date it was last checked."
  - q: "How is it kept up to date?"
    a: "All facts live in four small data files. A check runs before every update of the site, and once a month an automatic check opens every link and flags anything not re-checked for 90 days, as a GitHub issue."
---
**Try it:** the [India–EU Trade Deal guide](/india-eu-trade/), with pages for [Indian exporters](/india-eu-trade/find-buyers-in-europe/), [EU buyers](/india-eu-trade/find-suppliers-in-india/), [EU exporters](/india-eu-trade/export-to-india/) and [Indian importers](/india-eu-trade/import-from-europe/).

## The problem
India and the EU signed their free trade agreement on 16 December 2026. It isn't in force yet, but businesses on both sides want to know what will change for their products, when, and where to find buyers, suppliers, sales agents and trade fairs. That information is spread across long official documents and dozens of websites.

## What I built
- **A plain-English guide:** where the deal stands, a timeline, and what changes for each sector in both directions, with "duty today → duty after" bars drawn only from official figures.
- **A Lead Finder:** three taps (who you are, one of **11** sectors, what you need) give the 3–5 best of **27** official and well-known sources, each with numbered steps. The choice is kept in the page address, so results can be shared, and they can be saved as a PDF.
- **Four landing pages**, one for each type of trader, written around what people actually search for.

## How it stays accurate
1. Every fact was read on the official page before it went in. Facts that couldn't be checked were left out, and the guide says so.
2. All facts live in four small data files, each record with its source link and the date it was last checked. Changing the deal's status means editing one line.
3. A check runs before every update of the site, so a typo can't break the pages. Once a month an automatic check opens every link and flags anything not re-checked for 90 days, as one GitHub issue that closes itself when fixed. On the page, an old item shows an amber "may be out of date" note.

## How it was built
Plain HTML, CSS and 7 KB of JavaScript, with no framework. Everything is in the page itself, so it works with JavaScript off and search engines can read it. The India ⇄ EU picture and the duty bars are hand-made SVG. All **336** picker combinations are tested automatically in every deploy, so a broken Lead Finder can't go live; a browser test also covers keyboard use, the Back button, JavaScript turned off and a 360-pixel phone screen. Lighthouse (mobile, 18 December 2026) scored 100 for performance, accessibility and SEO, and 96 for best practices.
