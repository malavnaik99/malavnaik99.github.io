---
title: "India–EU Trade Deal: simple guide and Lead Finder"
summary: "The India–EU free trade agreement in plain English, with official duty figures for each sector, and a Lead Finder that points exporters, importers and buyers on both sides to official places to find partners."
problem: "India and the EU signed their free trade agreement on 16 December 2026. It isn't in force yet, but businesses on both sides already need to know what it changes for their products, when, and where to find buyers, suppliers, agents and trade fairs. Those answers are spread across long official documents and dozens of websites."
approach: "A plain-English guide (where the deal stands, a timeline, and what changes for each sector in both directions), a 3-tap Lead Finder, and one page for each type of trader. Every fact was read on an official European Commission or Government of India page, kept in four small data files, and built into fast static pages."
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
  - { src: /images/projects/india-eu-trade/india-eu-trade-1.webp, caption: "Where the deal stands, at the top of every page: signed, the European Parliament vote, and when it starts to apply.", width: 212, height: 374, alt: "India–EU Trade Deal guide on a phone: the heading, a one-line summary and the status bar: Signed 16 Dec 2026, EU Parliament vote date not set yet, starts to apply around summer 2027 (EU target)." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-2.webp, caption: "What changes for each sector: the duty today, the duty after, and when, with a link to the official source.", width: 212, height: 374, alt: "A sector card marked Pending: not yet in force, with duty bars: India's duty on EU machinery up to 44% to 0%, aircraft up to 11% to 0%, iron and steel up to 22% to 0%, for almost all products, each marked Phased." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-3.webp, caption: "The Lead Finder: three taps give the best places to start, each with numbered steps.", width: 212, height: 374, alt: "The Lead Finder with Buyers picked, showing the best 3 matches for an Indian textiles exporter, starting with the Enterprise Europe Network." }
try_url: "/india-eu-trade/"
demo_url: "/india-eu-trade/"   # the "See it live" button on this page
try_label: "Open the guide"
# Case study page design: _includes/trade/case-study.html (its counts come from the data files; only these two are typed in)
wide: true
case_study: trade/case-study.html
js_kb: 7   # size of assets/india-eu-trade.js (7.3 KB on 18 Dec 2026)
lighthouse: { date: 2026-12-18, performance: 100, accessibility: 100, best_practices: 96, seo: 100 }   # Lighthouse 13.9, mobile, live site; see india-eu-trade/README.md
featured: true
code_url: https://github.com/malavnaik99/malavnaik99.github.io/tree/main/india-eu-trade
schema_app: { name: "India–EU Lead Finder", url: /india-eu-trade/ }   # the app this code builds (SoftwareSourceCode targetProduct)
tech: [JavaScript, Inline SVG, Jekyll, Python, GitHub Actions]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What is the India–EU Trade Deal guide?"
    a: "A free guide on this site that explains the India–EU free trade agreement in plain English, with official duty figures for each sector, and a Lead Finder that points Indian exporters, Indian importers, EU buyers and EU exporters to official places to find partners. [Open the guide](/india-eu-trade/)."
  - q: "Where do the facts come from?"
    a: "Only from official pages: the European Commission's press releases, Q&A and factsheet, and India's Ministry of Commerce factsheet and press release. Every figure on the guide links to its source and shows the date it was last checked."
  - q: "How is it kept up to date?"
    a: "All facts live in four small data files, each with its source link and checked date. Every update of the site first checks the data and tests all 336 Lead Finder choices; once a month an automatic check opens every link and flags anything not re-checked for 90 days, as one GitHub issue that closes itself when fixed."
  - q: "Does the Lead Finder track visitors or sell contact lists?"
    a: "No. It only links to official and well-known sources. Your choices are kept in the page address, so results can be shared; the Lead Finder sets no cookies, stores nothing and sends nothing anywhere."
  - q: "What was the hardest part?"
    a: "Accuracy, not code. Official pages use different wording and sometimes different figures, so every fact carries its source and date, the wording follows the European Commission's own (the deal \"starts to apply\" provisionally, with an EU target of around summer 2027), and where two official pages disagree the guide says so instead of picking one quietly."
# Official sources, listed at the end of the case study (_includes/sources.html)
sources:
  - name: "European Commission press release IP/26/2838: EU and India sign trade agreement (16 Dec 2026)"
    url: https://ec.europa.eu/commission/presscorner/detail/en/ip_26_2838
  - name: "European Commission Q&A QANDA/26/185 on the EU–India trade agreement (updated 16 Dec 2026)"
    url: https://ec.europa.eu/commission/presscorner/detail/en/qanda_26_185
  - name: "European Commission factsheet: EU–India free trade agreement, main benefits"
    url: https://policy.trade.ec.europa.eu/eu-trade-relationships-country-and-region/countries-and-regions/india/eu-india-agreements/factsheet-eu-india-free-trade-agreement-main-benefits_en
  - name: "Government of India, Ministry of Commerce: factsheet on the India–EU trade deal (27 Jan 2026)"
    url: https://www.commerce.gov.in/files/2026-01/Factsheet-on-India-EU-trade-deal-27.1.2026_1.pdf
  - name: "Press Information Bureau, Government of India: conclusion of the India–EU talks (27 Jan 2026)"
    url: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219065
---

- **Facts are data, not text.** Every status step, duty figure and source lives in one of four small JSON files with its source link and the date it was checked. The pages, the share images and the checks are all built from them, so when the European Parliament votes, updating the guide means editing one line.
- **No framework.** Plain HTML, CSS and 7 KB of JavaScript. Everything is in the page itself, so it loads fast, works with JavaScript switched off, and search engines and AI assistants can read all of it. The India ⇄ EU picture and the duty bars are hand-made SVG.
- **The address is the state.** The Lead Finder keeps its three choices in the page address instead of in storage: results can be shared or bookmarked, the Back button works, and there's nothing to store or protect.
- **Tests where mistakes would hurt.** The ranking is a small function tested on all 336 choices in every deploy, so a new source with a missing tag can't quietly break a page. A browser test checks the real pages, a 360-pixel phone screen and the no-JavaScript view before a design change goes live.
- **One page per type of trader.** Indian exporters, Indian importers, EU buyers and EU exporters search for different things, so each has its own page with its own direction of duties, a short "Get ready" checklist and its own questions, while sharing the same data.
- **Honest about what isn't known.** The guide uses the Commission's wording ("starts to apply", around summer 2027, a target and not a date), leaves out sources whose facts couldn't be checked, and flags figures where two official pages disagree.

### What's next

When the European Parliament votes and the deal starts to apply, the status, the cards ("Pending" becomes "Confirmed") and the share images are updated from the data files, not by rewriting pages. Until then, a monthly automatic check keeps every link and date honest.
