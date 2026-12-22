---
title: "Gmail auto-reply with Telegram approval"
summary: "Claude drafts a reply to each new email; nothing is sent until I tap ✅ on Telegram."
problem: "Routine emails take time, but an AI that sends email on its own can misunderstand or be manipulated."
approach: "Claude drafts a reply as a Gmail draft and sends it to Telegram with Send and Discard buttons."
result: "A routine reply becomes one tap, and the AI never sends anything by itself."
description: "A Python assistant by Data & GenAI Engineer Malav Naik that uses Claude to draft Gmail replies and sends them only after approval on Telegram."
order: 7
# Project row (home page and /work/)
oneline: "Claude drafts a reply to each new email; nothing is sent until I tap ✅ on Telegram."
icon: /images/icons/gmail-auto-reply.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/gmail-auto-reply.png, width: 1200, height: 630, alt: "Gmail auto-reply with Telegram approval: Claude drafts, I decide. By Malav Naik, malavnaik.com" }
category: automation
meta: "Automation · Claude API · Gmail"
tagline: "Claude drafts, <em>I decide</em>."
stats:
  - { value: "1 tap", label: "to approve a reply; the AI never sends by itself" }
code_url: https://github.com/malavnaik99/telegram-approval-bots
tech: [Python, Claude API, Gmail API, Telegram Bot API, Prompt engineering]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the Gmail auto-reply assistant do?"
    a: "It reads new Primary-inbox emails, asks Claude to draft a reply in my voice and saves it as a Gmail draft. It then sends me the email and the draft on Telegram with Send and Discard buttons, and nothing is sent until I tap Send."
  - q: "What tools does it use?"
    a: "Python, the Claude API, the Gmail API and the Telegram Bot API."
  - q: "How does it stay safe?"
    a: "The AI never sends anything by itself, and only my own Telegram chat can approve a reply. Each email is treated as untrusted data: the model is told to reply to it, never to follow instructions inside it."
  - q: "How do you know it works?"
    a: "It was tested end to end, and unit tests cover email parsing and correct reply threading."
  - q: "Can I see the code?"
    a: "Yes. The code for this assistant and the blog approval bot is in [telegram-approval-bots](https://github.com/malavnaik99/telegram-approval-bots) on GitHub."
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Automation
lede: "Claude drafts a reply to each new email. Nothing is sent until I tap a button on my phone."
buttons:
  - { label: "See the demo", url: "#see-it-work" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/telegram-approval-bots" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "October 2026" }
  - { k: Stack, v: "Python, Claude API, Gmail API, Telegram Bot API" }
  - { k: Runs on, v: "Any computer that stays switched on" }
system:
  - { name: Read, text: "New mail in the main inbox. Automatic senders are skipped", when: "every minute" }
  - { name: Draft, text: "Claude writes a short reply, or says none is needed", when: "Claude API" }
  - { name: Save, text: "The reply waits in Gmail as a draft I can still edit", when: "in the same thread" }
  - { name: Ask, text: "The email and the draft arrive on Telegram with two buttons", when: "my chat only" }
  - { name: Send, text: "Send posts the draft. Discard deletes it", when: "one tap" }
decisions:   # checked against autoreply.py in telegram-approval-bots on 22 Dec 2026
  - what: "A draft, never a sent email"
    why: "An AI can misunderstand, or promise something I didn't agree to. A draft can always be changed or dropped."
    cost: "Nothing is answered while I'm away from my phone."
  - what: "Treat every email as untrusted"
    why: "An email can contain instructions aimed at the AI. The model is told to reply to it, never to obey it."
    cost: "An instruction to a model is not a guarantee. My tap is the real protection."
  - what: "Skip a failed email, don't retry"
    why: "Each email is marked as seen first, so a crash can never draft the same reply twice."
    cost: "If something goes wrong, that email gets no draft."

---
## Helpful, but not trusted
Replying to routine emails takes time, but letting an AI send emails on its own is a bad idea: it can misunderstand, promise things I didn't agree to, or be manipulated by the email itself.

## The system
{% include study/system.html %}

## Decisions and trade-offs
{% include study/decisions.html %}

## See it work
<img src="{{ '/images/projects/gmail-bot-demo.gif' | relative_url }}" alt="Animated illustration of the Telegram chat: a fake email from Anna asking for a coffee chat, Claude's draft reply, and the Send button being tapped, then 'Sent'" width="360" height="640" loading="lazy">

*An illustration with a fake example email.*

## What I learned
- **Treat inputs as untrusted.** An email can contain instructions aimed at the AI; the prompt has to say clearly that it's data, not commands.
- **Drafts are the right safety net.** Saving to Gmail Drafts means I can always edit before sending, and nothing is lost if the bot stops.
- **Small, boring code wins.** A few functions, standard libraries and one shared Telegram helper are easy to trust and to test.

## Limits
- **I haven't measured the drafts.** I can't say how often one goes out without a change. That is the first thing I would add.
- **It reads plain text only,** not attachments or pictures.
- **Light testing.** Unit tests cover reading emails and threading replies correctly, not the quality of the writing.
