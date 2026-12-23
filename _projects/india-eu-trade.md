---
title: "India–EU Trade Deal: simple guide and Partner Finder"
headline: "Building a smarter gateway to India–EU trade"   # the case study's h1 (the title stays the name of the product on /work/)
launched: 2026-12-17
summary: "The India–EU free trade agreement in plain English, with official duty figures for each sector, and a Partner Finder that points exporters, importers and buyers on both sides to official places to find partners."
problem: "India and the EU signed their free trade agreement on 16 December 2026. It isn't in force yet, but businesses on both sides already need to know what it changes for their products, when, and where to find buyers, suppliers, agents and trade fairs. Those answers are spread across long official documents and dozens of websites."
approach: "A plain-English guide (where the deal stands, a timeline, and what changes for each sector in both directions), a 3-tap Partner Finder, and one page for each type of trader. Every fact was read in the agreement itself or on an official EU or Government of India page, kept in small data files, and built into fast static pages."
result: "A guide and Partner Finder with 33 sources, four pages for each type of trader, and a weekly automatic check of every link and the official pages behind it."
seo_title: "Case Study: Building an India–EU Trade Deal Guide & Partner Finder"
description: "Case study: how Malav Naik built a free India–EU trade guide and Partner Finder, with official data files, automatic checks and all 240 choices tested."
order: 5.5
# Project row (home page and /work/)
oneline: "What the India–EU trade deal changes for each sector, and a 3-tap Partner Finder for buyers, suppliers, agents and trade fairs."
icon: /images/icons/india-eu-trade.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/india-eu-trade.png, width: 1200, height: 630, alt: "India–EU Trade Deal: simple guide and Partner Finder: The India–EU trade deal, in plain English. By Malav Naik, malavnaik.com" }
category: tools
meta: "Guide · Partner Finder · Official sources"
tagline: "The India–EU trade deal, <em>in plain English</em>."
stats:
  - { claim: sources, label: "official and well-known sources, each with steps" }
  - { claim: sectors, label: "sectors in the Partner Finder" }
  - { claim: choices, label: "picker combinations tested" }
screenshots:
  - { src: /images/projects/india-eu-trade/india-eu-trade-1.webp, caption: "On a phone: the guide's opening screen.", width: 212, height: 374, alt: "India–EU Trade Deal guide on a phone: the heading India–EU Trade Deal: a new era of trade opportunities, a short summary saying the deal is signed but not in force yet, and the buttons Open the Partner Finder and What changes for my sector." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-2.webp, caption: "What changes for each sector: the duty today, the final duty, and when it's reached, with links to check it.", width: 212, height: 374, alt: "A sector card marked Negotiated, not in force, with duty bars: India's duty on EU machinery up to 44% to 0%, aircraft up to 11% to 0%, iron and steel up to 22% to 0%, for almost all products, each marked Phased and reached between day one and year 11." }
  - { src: /images/projects/india-eu-trade/india-eu-trade-3.webp, caption: "The Partner Finder: three taps give the places that fit, why each is shown and how to use it.", width: 212, height: 374, alt: "The Partner Finder on a phone with Buyers picked: 3 places to start for an Indian exporter of textiles and clothing, the first being TEXPROCIL, the cotton textiles council, marked Best match, with the reason it is shown." }
try_url: "/india-eu-trade/"
demo_url: "/india-eu-trade/"   # the "See it live" button on this page
try_label: "Open the guide"
# Desktop screenshots on the case study: the first is the hero picture, the last is shown with the Partner Finder (scripts/trade_screenshots.js)
case_shots:
  - { src: /images/projects/india-eu-trade/desktop-guide.webp, caption: "The guide's opening screen.", width: 1200, height: 750, alt: "The India–EU Trade Deal guide on a desktop: a serif heading, the two main buttons, a map joining Brussels and New Delhi, and the top of the deal status panel: signed 16 Dec 2026, not in force yet." }
  - { src: /images/projects/india-eu-trade/desktop-journeys.webp, caption: "Four journeys, one for each side of the trade, each with sourced benefits.", width: 1200, height: 750, alt: "Which way are you trading? Four columns for Indian exporters, Indian importers, EU buyers or importers and EU exporters, each with three sourced benefits and a link to its own guide." }
  - { src: /images/projects/india-eu-trade/desktop-sectors.webp, caption: "Duties by sector: today's duty, the final negotiated one, and the year it's reached.", width: 1200, height: 750, alt: "A chart headed Today's duty, the negotiated one, and when: a line for each product group from today's duty down to the final one, with the year it's reached on the right, for example textiles and clothing up to 12% today, 0% from day one." }
  - { src: /images/projects/india-eu-trade/desktop-finder.webp, caption: "The Partner Finder after three taps: who runs each place, why it is shown, what is free, and numbered steps.", width: 1200, height: 750, alt: "The Partner Finder's last step with Buyers chosen, for an Indian textiles exporter: 3 places to start, the cotton textiles council TEXPROCIL marked Best match, each with the reason it is shown, an access note, numbered steps and an Open button." }
# Case study page design: _includes/trade/case-study.html (its counts come from the data files; only these two are typed in)
wide: true
body_class: tr-page   # India–EU trade design (fonts and colours scoped to .tr-page in assets/site.css)
case_study: trade/case-study.html
lighthouse: { date: 2026-12-18, performance: 98, accessibility: 100, best_practices: 96, seo: 100 }   # Lighthouse 12.8, mobile, live site, the guide /india-eu-trade/ after the second redesign (lowest of 2 runs); see india-eu-trade/README.md
code_url: https://github.com/malavnaik99/malavnaik99.github.io/tree/main/india-eu-trade
schema_app: { name: "India–EU Partner Finder", url: /india-eu-trade/ }   # the app this code builds (SoftwareSourceCode targetProduct)
tech: [JavaScript, Inline SVG, Jekyll, Python, GitHub Actions]
stack:   # "Technology" on the case study: what each part does here
  - { name: "Jekyll", role: "Builds every page from the data files; hosted free on GitHub Pages." }
  - { name: "HTML & CSS", role: "Semantic, responsive pages and the duty bars; the design is scoped to these pages only." }
  - { name: "JavaScript", role: "No framework: the sector filter and the Partner Finder's ranking, progress, sharing and PDF." }
  - { name: "SVG", role: "The India ⇄ EU picture and the icons, drawn by hand, no image requests." }
  - { name: "Python", role: "Checks the data on every deploy, makes the share images, runs the weekly check of links and official pages." }
  - { name: "GitHub Actions", role: "Builds, tests and deploys; files one plain-English issue when something needs fixing." }
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What is the India–EU Trade Deal guide?"
    a: "A free guide on this site that explains the India–EU free trade agreement in plain English, with official duty figures for each sector, and a Partner Finder that points Indian exporters, Indian importers, EU buyers and EU exporters to official places to find partners. [Open the guide](/india-eu-trade/)."
  - q: "Where do the facts come from?"
    a: "Only from official sources: the agreement's own text and tariff schedules, the European Commission's press releases, Q&A and factsheets, and India's Ministry of Commerce factsheet, press release and FAQ. Every figure on the guide links to its source and shows the date it was last checked."
  - q: "How is it kept up to date?"
    a: "All facts live in a few small data files, each with its source link and checked date. Every update of the site first checks the data and tests all 240 Partner Finder choices; once a week an automatic check opens every link, watches six official pages for changes and says which facts are due for a person to look at again, as one GitHub issue that closes itself when fixed. Any change to a published figure is logged on the guide."
  - q: "Does the Partner Finder track visitors or sell contact lists?"
    a: "No. It only links to official and well-known sources. Your choices are kept in the page address, so results can be shared; the Partner Finder sets no cookies, stores nothing and sends nothing anywhere."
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
  - name: "The agreement's text, tariff schedules and rules of origin (European Commission)"
    url: https://policy.trade.ec.europa.eu/eu-trade-relationships-country-and-region/countries-and-regions/india/eu-india-agreements/text-agreements_en
  - name: "Government of India (PIB): FAQ on the India–EU free trade agreement (17 Dec 2026)"
    url: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2350894
  - name: "Government of India, Ministry of Commerce: factsheet on the India–EU trade deal (27 Jan 2026)"
    url: https://www.commerce.gov.in/files/2026-01/Factsheet-on-India-EU-trade-deal-27.1.2026_1.pdf
  - name: "Press Information Bureau, Government of India: conclusion of the India–EU talks (27 Jan 2026)"
    url: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219065
---

- **Facts are data, not text.** Every status step, duty figure and source lives in a small JSON file with its source link and the date it was checked. The pages, the share images and the checks are all built from them, so when the European Parliament votes, updating the guide means editing one line.
- **No framework.** Plain HTML, CSS and a few kilobytes of JavaScript (the exact size is measured on every deploy and shown at the top of this page). All the content is in the page itself, so it loads fast, reads without JavaScript, and search engines and AI assistants can read all of it; only the interactive parts (the Partner Finder picker, the sector filter, sharing and PDF) need JavaScript. The India ⇄ EU picture and the icons are hand-made SVG; the duty bars are plain CSS.
- **The address is the state.** The Partner Finder keeps its three choices in the page address instead of in storage: results can be shared or bookmarked, the Back button works, and there's nothing to store or protect.
- **Tests where mistakes would hurt.** The ranking is a small function tested on all 240 choices in every deploy: every place shown must fit the visitor and the sector. An earlier test only checked that three to five results came back, and it passed while showing pharma fairs to leather importers; a test has to measure what the reader needs. A browser test checks the real pages, a 360-pixel phone screen and the no-JavaScript view before a design change goes live.
- **One page per type of trader.** Indian exporters, Indian importers, EU buyers and EU exporters search for different things, so each has its own page with its own direction of duties, a short "Get ready" checklist and its own questions, while sharing the same data.
- **A final rate never shows without its timing.** EU wine ends at 20% duty in India, but only in year 8; it starts at 75%. The first version of this guide showed only the end point. Checking every figure against the agreement's own tariff schedules caught it, and now a deploy stops if a rate that arrives later has no first-year figure, or a quota has no size.
- **Honest about what isn't known.** The guide uses the Commission's wording ("starts to apply", around summer 2027, a target and not a date), leaves out sources whose facts couldn't be checked, says when it knows only one good place, and lists the official figures that disagree.

### What's next

When the European Parliament votes and the deal starts to apply, the status, the cards ("Negotiated · not in force" becomes "In force") and the share images are updated from the data files, not by rewriting pages. Until then, a weekly automatic check watches the links and the official pages. It only reports: a person decides whether a fact has changed.
