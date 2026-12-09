---
title: "Blog automation bot with a human check"
summary: "Publishes only the posts I've fact-checked and approved, to my blog, DEV and LinkedIn every Monday – running for free on GitHub Actions."
problem: "Cross-posting by hand to four sites is slow, but nothing should go public under my name without me seeing it first."
approach: "A Python bot on GitHub Actions that publishes only posts I've marked ready, and reports every step on Telegram."
result: "Posts go to the blog, DEV and LinkedIn in about a minute of my time, on GitHub's free tier."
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
    a: "Every Monday from 9:00 it publishes the next two posts in the queue to this blog, then to DEV and LinkedIn, and sends me the steps for Medium. A post only joins the queue once I've fact-checked it and marked it ready, so nothing goes public without my approval."
  - q: "What tools does it use?"
    a: "Python on GitHub Actions, with a workflow that runs every hour, the Telegram Bot API for reports, and the official DEV and LinkedIn Posts APIs. Posts are plain Markdown files published to this Jekyll site on GitHub Pages."
  - q: "How do you know it works?"
    a: "30 automated tests cover post selection, the blog transformation, the never-twice rule, the repeated-photo check, LinkedIn text escaping and login reminders, and they run before every bot run. The bot records each platform's result as soon as it succeeds, so a re-run never posts twice, and any failure is reported to me in plain words."
  - q: "How much does it cost to run?"
    a: "Nothing. It runs entirely on GitHub's free tier, with no server to keep switched on."
  - q: "Can I see the code?"
    a: "Yes. The original, tap-to-approve version of this bot and the Gmail approval bot are in [telegram-approval-bots](https://github.com/malavnaik99/telegram-approval-bots) on GitHub."
---
## The problem
I wanted to publish two posts a week on my own site and cross-post them to DEV, LinkedIn and Medium. Doing that by hand means copying text, uploading photos and fixing links four times per post. But fully automatic posting is risky: nothing should go public under my name without me seeing it first.

## What I built
A bot that does all the publishing work, but **only for posts I've approved**. Every Monday from 9:00 it publishes the next two posts in the queue to this blog, then to DEV and LinkedIn, and sends me the 30-second Medium import steps. A post only joins the queue once I've fact-checked it and marked it `ready`.

At first it waited for a tap: every Monday it sent previews to Telegram, and nothing went out until I tapped ✅. On 27 October 2026 I moved that check earlier, to when a post is marked ready, where there's time to check sources. Monday posts now go out by themselves, and Telegram reports what happened.

## How it works

<svg viewBox="0 0 640 400" role="img" aria-labelledby="bb-title" style="width:100%;height:auto;max-width:640px" font-family="sans-serif" font-size="14">
  <title id="bb-title">Flow: approved post files are picked up every Monday; GitHub Actions publishes them to the blog, then DEV and LinkedIn, and sends Medium steps</title>
  <g fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="200" y="10" width="240" height="44" rx="8"/><rect x="200" y="90" width="240" height="44" rx="8"/>
    <rect x="200" y="170" width="240" height="44" rx="8"/><rect x="200" y="250" width="240" height="44" rx="8"/>
    <rect x="10" y="340" width="140" height="44" rx="8"/><rect x="170" y="340" width="140" height="44" rx="8"/>
    <rect x="330" y="340" width="140" height="44" rx="8"/><rect x="490" y="340" width="140" height="44" rx="8"/>
    <path d="M320 54v32M320 134v32M320 214v32M320 294v20M80 314h480M80 314v22M240 314v22M400 314v22M560 314v22"/>
  </g>
  <g fill="currentColor" text-anchor="middle">
    <text x="320" y="37">Approved posts (Markdown)</text>
    <text x="320" y="117">Monday 09:00: next two posts</text>
    <text x="320" y="197">GitHub Actions (hourly)</text>
    <text x="320" y="277">Blog live? (waits for HTTP 200)</text>
    <text x="80" y="367">My blog</text><text x="240" y="367">DEV</text>
    <text x="400" y="367">LinkedIn</text><text x="560" y="367">Medium steps</text>
  </g>
</svg>

1. **Posts are plain Markdown files** with front matter (title, tags, photo, where to post, status). Only posts I've marked `ready` – and with no open fact-check note – are published.
2. **A GitHub Actions workflow runs every hour.** On Mondays from 9:00 it publishes the week's two posts. It also reads Telegram button taps (only from my own chat; anyone else's taps are ignored).
3. **It publishes to my blog first** by committing the post to this GitHub Pages site, then **waits until the page actually loads** before posting anywhere else, so the links never point to a missing page.
4. **DEV** gets the full article with my blog as the canonical (original) source. **LinkedIn** gets a short post with the photo, an intro and the link, through LinkedIn's official Posts API.
5. **Never twice:** after each platform succeeds, the bot writes the URL into the post file and commits it straight away. A re-run skips whatever is already done, and a failure on one platform is reported to me in plain words while the others carry on.
6. **LinkedIn logins expire every ~60 days.** The bot reminds me a week before; I log in through a small page on this site and send the code to the bot, which stores the new token securely as a GitHub secret.

## Demo
<img src="{{ '/images/projects/blog-bot-demo.gif' | relative_url }}" alt="Animated illustration of the Telegram chat: a post preview, the Post button being tapped, then confirmations for the blog, DEV and LinkedIn, the Medium steps and a status table" width="360" height="640" loading="lazy">

*An illustration of the original tap-to-approve flow, recreated with example content.*

## Results
{% include automation-lab.html %}

- In use since October 2026: posts going out to [this blog]({{ '/writing/' | relative_url }}), [DEV](https://dev.to/malavnaik_0381711024683d4), LinkedIn and Medium.
- Publishing takes none of my time apart from the 30-second Medium import, instead of copying, pasting and re-uploading each post on four sites.
- Runs entirely on GitHub's free tier – no server, nothing to keep switched on.
- 30 automated tests cover post selection, the blog transformation, the never-twice rule, the repeated-photo check, LinkedIn text escaping and login reminders; they run before every bot run.

## What I learned
- **Human approval is a feature, not a limitation.** It works best before a post is queued, when there's time to check facts; the bot does almost all of the rest.
- **Record progress immediately.** Writing each platform's result before moving on is what makes re-runs safe.
- **Use official APIs.** LinkedIn and DEV both offer them; browser automation would break their terms and risk the account.
