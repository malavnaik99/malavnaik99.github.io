---
title: "Blog automation bot with Telegram approval"
summary: "Writes nothing until I approve on Telegram, then publishes each post to my blog, DEV and LinkedIn – running for free on GitHub Actions."
problem: "Cross-posting by hand to four sites is slow, but nothing should go public under my name without me seeing it first."
approach: "A Python bot on GitHub Actions that previews each post on Telegram and publishes only after one tap."
result: "Posts go to the blog, DEV and LinkedIn in about a minute of my time, on GitHub's free tier."
description: "A Python bot by Data & GenAI Engineer Malav Naik that previews blog posts on Telegram and, after approval, publishes them to the blog, DEV and LinkedIn."
order: 6
# Project row (home page and /work/)
oneline: "Writes nothing until I approve on Telegram, then publishes each post to my blog, DEV and LinkedIn."
icon: /images/icons/blog-automation-bot.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/blog-automation-bot.png, width: 1200, height: 630, alt: "Blog automation bot with Telegram approval: Nothing goes public until I approve it. By Malav Naik, malavnaik.com" }
category: automation
meta: "Automation · GitHub Actions · Telegram"
status: Live
tagline: "Nothing goes public <em>until I approve it</em>."
stats:
  - { lab: posts_published, label: "posts published, each approved on Telegram" }   # _data/automation.json
  - { lab: posts_queued, label: "posts queued, waiting for approval" }
chart: "automation"
try_url: "/projects/blog-automation-bot/#sandbox-automation"
try_label: "Watch the flow"
featured: true
sandbox: automation
code_url: https://github.com/malavnaik99/telegram-approval-bots
tech: [Python, GitHub Actions, Telegram Bot API, DEV (Forem) API, LinkedIn Posts API, Jekyll]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the blog automation bot do?"
    a: "Every Monday at 9:00 it sends me previews of my next two posts on Telegram. When I tap ✅ it publishes the post to this blog, then to DEV and LinkedIn, and sends me the steps for Medium; nothing goes public without that tap."
  - q: "What tools does it use?"
    a: "Python on GitHub Actions, with a workflow that runs every 15 minutes, the Telegram Bot API for approvals, and the official DEV and LinkedIn Posts APIs. Posts are plain Markdown files published to this Jekyll site on GitHub Pages."
  - q: "How do you know it works?"
    a: "10 automated tests cover post selection, the blog transformation, the never-twice rule, LinkedIn text escaping and login reminders, and they run before every bot run. The bot records each platform's result as soon as it succeeds, so a re-run never posts twice, and any failure is reported to me in plain words."
  - q: "How much does it cost to run?"
    a: "Nothing. It runs entirely on GitHub's free tier, with no server to keep switched on."
  - q: "Can I see the code?"
    a: "Yes. The code for this bot and the Gmail approval bot is in [telegram-approval-bots](https://github.com/malavnaik99/telegram-approval-bots) on GitHub."
---
## The problem
I wanted to publish two posts a week on my own site and cross-post them to DEV, LinkedIn and Medium. Doing that by hand means copying text, uploading photos and fixing links four times per post. But fully automatic posting is risky: nothing should go public under my name without me seeing it first.

## What I built
A bot that does all the publishing work and **waits for one tap from me**. Every Monday at 9:00 it sends me previews of my next two posts on Telegram. When I tap ✅, it publishes the post to this blog, then to DEV and LinkedIn, and sends me the 30-second Medium import steps. When I tap ❌, the post waits until next week.

## How it works

<svg viewBox="0 0 640 400" role="img" aria-labelledby="bb-title" style="width:100%;height:auto;max-width:640px" font-family="sans-serif" font-size="14">
  <title id="bb-title">Flow: post files go to a Telegram preview; after approval GitHub Actions publishes to the blog, then DEV and LinkedIn, and sends Medium steps</title>
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="200" y="10" width="240" height="44" rx="8"/><rect x="200" y="90" width="240" height="44" rx="8"/>
    <rect x="200" y="170" width="240" height="44" rx="8"/><rect x="200" y="250" width="240" height="44" rx="8"/>
    <rect x="10" y="340" width="140" height="44" rx="8"/><rect x="170" y="340" width="140" height="44" rx="8"/>
    <rect x="330" y="340" width="140" height="44" rx="8"/><rect x="490" y="340" width="140" height="44" rx="8"/>
    <path d="M320 54v32M320 134v32M320 214v32M320 294v20M80 314h480M80 314v22M240 314v22M400 314v22M560 314v22"/>
  </g>
  <g fill="currentColor" text-anchor="middle">
    <text x="320" y="37">Post files (Markdown)</text>
    <text x="320" y="117">Monday: Telegram preview ✅ / ❌</text>
    <text x="320" y="197">GitHub Actions (every 15 min)</text>
    <text x="320" y="277">Blog live? (waits for HTTP 200)</text>
    <text x="80" y="367">My blog</text><text x="240" y="367">DEV</text>
    <text x="400" y="367">LinkedIn</text><text x="560" y="367">Medium steps</text>
  </g>
</svg>

1. **Posts are plain Markdown files** with front matter (title, tags, photo, where to post, status). Only posts I've marked `ready` – and with no open fact-check note – are offered.
2. **A GitHub Actions workflow runs every 15 minutes.** It reads Telegram button taps (only from my own chat; anyone else's taps are ignored) and on Mondays sends the week's previews.
3. **On ✅ it publishes to my blog first** by committing the post to this GitHub Pages site, then **waits until the page actually loads** before posting anywhere else, so the links never point to a missing page.
4. **DEV** gets the full article with my blog as the canonical (original) source. **LinkedIn** gets a short post with the photo, an intro and the link, through LinkedIn's official Posts API.
5. **Never twice:** after each platform succeeds, the bot writes the URL into the post file and commits it straight away. A re-run skips whatever is already done, and a failure on one platform is reported to me in plain words while the others carry on.
6. **LinkedIn logins expire every ~60 days.** The bot reminds me a week before; I log in through a small page on this site and send the code to the bot, which stores the new token securely as a GitHub secret.

## Demo
<img src="{{ '/images/projects/blog-bot-demo.gif' | relative_url }}" alt="Animated illustration of the Telegram chat: a post preview, the Post button being tapped, then confirmations for the blog, DEV and LinkedIn, the Medium steps and a status table" width="360" height="640" loading="lazy">

*An illustration of the real flow, recreated with example content.*

## Results
{% include automation-lab.html %}

- In use since October 2026: posts going out to [this blog]({{ '/writing/' | relative_url }}), [DEV](https://dev.to/malavnaik_0381711024683d4), LinkedIn and Medium, with one tap each.
- {{ site.data.automation.posts_queued }} posts queued at two a week; each one takes me about a minute (one tap, plus the Medium import) instead of copying, pasting and re-uploading it on four sites.
- Runs entirely on GitHub's free tier – no server, nothing to keep switched on.
- 10 automated tests cover post selection, the blog transformation, the never-twice rule, LinkedIn text escaping and login reminders; they run before every bot run.

## What I learned
- **Human approval is a feature, not a limitation.** One tap keeps me in control while the bot does almost all of the work.
- **Record progress immediately.** Writing each platform's result before moving on is what makes re-runs safe.
- **Use official APIs.** LinkedIn and DEV both offer them; browser automation would break their terms and risk the account.
