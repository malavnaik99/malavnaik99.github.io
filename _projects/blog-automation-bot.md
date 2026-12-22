---
title: "Blog automation bot with a human check"
summary: "Publishes only the posts I've fact-checked and approved, to my blog, DEV and LinkedIn every Monday – running for free on GitHub Actions."
problem: "Cross-posting by hand to four sites is slow, but nothing should go public under my name without me seeing it first."
approach: "A Python bot on GitHub Actions that publishes only posts I've marked ready, and reports every step on Telegram."
result: "Posts go to the blog, DEV and LinkedIn in about a minute of my time, on GitHub's free tier."
resume: "Publishes only the articles I have checked and approved, to three sites every Monday, and never posts the same one twice. Python, GitHub Actions, Telegram, DEV and LinkedIn APIs."   # shown on /resume/ and in its PDF
description: "A Python bot by Data & GenAI Engineer Malav Naik that publishes approved blog posts to the blog, DEV and LinkedIn every Monday and reports on Telegram."
order: 6
# Project row (home page and /work/)
oneline: "Publishes only the posts I've approved, to my blog, DEV and LinkedIn, every Monday."
icon: /images/icons/blog-automation-bot.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/blog-automation-bot.png, width: 1200, height: 630, alt: "Blog automation bot with a human check: Nothing goes public until I approve it. By Malav Naik, malavnaik.com" }
category: automation
meta: "Automation · GitHub Actions · Telegram"
status: Live
tagline: "Nothing goes public <em>until I approve it</em>."
stats:
  - { lab: posts_published, label: "posts published, each approved first" }   # _data/automation.json
  - { lab: posts_queued, label: "approved posts in the queue" }
try_url: "/projects/blog-automation-bot/#sandbox-automation"
try_label: "Watch the flow"
code_url: https://github.com/malavnaik99/telegram-approval-bots
tech: [Python, GitHub Actions, Telegram Bot API, DEV (Forem) API, LinkedIn Posts API, Jekyll]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the blog automation bot do?"
    a: "Every Monday from 9:00 it publishes the next two posts in the queue to this blog, then to DEV and LinkedIn, and sends me the steps for Medium. A post only joins the queue once I've fact-checked it and marked it ready, so nothing goes public without my approval."
  - q: "What tools does it use?"
    a: "Python on GitHub Actions, with a workflow that runs every hour, the Telegram Bot API for reports, and the official DEV and LinkedIn Posts APIs. Posts are plain Markdown files published to this Jekyll site on GitHub Pages."
  - q: "How do you know it works?"
    a: "Automated tests cover post selection, the blog transformation, the never-twice rule, the repeated-photo check, LinkedIn text escaping and login reminders, and they run before every bot run. The bot records each platform's result as soon as it succeeds, so a re-run never posts twice, and any failure is reported to me in plain words."
  - q: "How much does it cost to run?"
    a: "Nothing. It runs entirely on GitHub's free tier, with no server to keep switched on."
  - q: "Can I see the code?"
    a: "Yes. The original, tap-to-approve version of this bot and the Gmail approval bot are in [telegram-approval-bots](https://github.com/malavnaik99/telegram-approval-bots) on GitHub."
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Automation
lede: "It publishes my writing to four places every Monday, and only what I have fact-checked and approved."
buttons:
  - { label: "Watch the flow", url: "#watch-the-flow" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/telegram-approval-bots" }
facts:
  - { k: Role, v: "Designed, built and run by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Running, v: "Since October 2026" }
  - { k: Stack, v: "Python, GitHub Actions, Telegram, DEV and LinkedIn APIs, Jekyll" }
  - { k: Cost, v: "€0, on GitHub's free tier" }
results:   # lab: numbers the bot writes itself after every post (_data/automation.json)
  - { lab: posts_published, label: "posts published, each approved first" }
  - { lab: posts_queued, label: "approved posts waiting in the queue" }
  - { value: "30 sec", label: "of my time per post, for the one site without a way in for robots" }
system:
  - { name: Approve, text: "I fact-check a post and mark it ready. An open question keeps it out", when: "any time" }
  - { name: Pick, text: "The next two approved posts in the queue", when: "Mondays from 9:00" }
  - { name: Publish, text: "My site first, then wait until the page really loads", when: "GitHub Pages" }
  - { name: Share, text: "DEV gets the article, LinkedIn a short post. Both link back", when: "official APIs" }
  - { name: Record, text: "Save each result at once, so a repeat run never posts twice", when: "after every site" }
decisions:   # from the page's own history and the public version of the bot (telegram-approval-bots), 22 Dec 2026
  - what: "Approve early, not at the last minute"
    why: "At first it asked me to tap a button on Monday morning. On 27 October 2026 I moved the check to when a post is written, when there is time to read the sources."
    cost: "Nothing asks me again on Monday, so a mistake I approved will go out."
  - what: "My own site first, then wait"
    why: "The other posts link to it, so they must never point to a missing page."
    cost: "If my site is down, nothing goes out anywhere."
  - what: "Official ways in only"
    why: "Steering a browser by robot would break the sites' rules and put my accounts at risk."
    cost: "Medium has no official way in, so I import those posts by hand."

---
## Four copies of every post
I wanted to publish two posts a week on my own site and share them on DEV, LinkedIn and Medium. By hand that means copying text, uploading photos and fixing links four times per post. But fully automatic posting is risky: nothing should go public under my name without me seeing it first.

## The system
{% include study/system.html %}

## Decisions and trade-offs
{% include study/decisions.html %}

## How it is tested
Automated tests run before every bot run. They cover which posts are picked, how a post is converted for the site, the never-twice rule, the repeated-photo check, LinkedIn's text rules and the login reminders. If one site fails, the bot tells me in plain words and carries on with the others.

## Watch the flow
{% include sandbox-automation.html %}

<img src="{{ '/images/projects/blog-bot-demo.gif' | relative_url }}" alt="Animated illustration of the Telegram chat: a post preview, the Post button being tapped, then confirmations for the blog, DEV and LinkedIn, the Medium steps and a status table" width="360" height="640" loading="lazy">

*An illustration of the original tap-to-approve flow, recreated with example content.*

{% include automation-lab.html %}

## What I learned
- **Human approval is a feature, not a limitation.** It works best before a post is queued, when there's time to check facts; the bot does almost all of the rest.
- **Record progress immediately.** Writing each platform's result before moving on is what makes re-runs safe.
- **Use official APIs.** LinkedIn and DEV both offer them; browser automation would break their terms and risk the account.

## Limits
- **LinkedIn logins expire** about every 60 days. The bot reminds me a week before, and I log in again by hand.
- **The public code is the first version,** which waits for a tap on Telegram. The one running today is in a private repository, because it holds my drafts.
