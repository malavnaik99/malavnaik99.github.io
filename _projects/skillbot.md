---
title: "SkillBot: from job title to the skills it needs"
summary: "My MSc project on personalised learning with large language models and knowledge graphs – plus a free, tested rebuild you can try in your browser: type a job title and see the skills real job ads ask for."
problem: "Job ads and course catalogues live apart, so \"what do I need to learn for this job?\" is usually guesswork."
approach: "MSc research on an LLM plus a knowledge graph, and a free in-browser rebuild that matches a job title to similar public job ads."
result: "About 5 of 10 suggested skills appear in the real ad, in a leave-one-out test on 1,167 ads (48%)."
resume: "MSc research on a fine-tuned LLM with a knowledge graph, then rebuilt to run free in the browser. 48% of its suggested skills appear in the real ad, tested on 1,167 job ads. Python, LLMs, knowledge graphs, sentence-transformers."   # shown on /resume/ and in its PDF
description: "SkillBot by Data & GenAI Engineer Malav Naik: MSc research combining an LLM and a knowledge graph for skill recommendations, plus an in-browser skills explorer."
order: 4
# Project row (home page and /work/)
oneline: "Type a job title and see the skills real job ads ask for: a tested rebuild of my MSc project."
icon: /images/icons/skillbot.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/skillbot.png, width: 1200, height: 630, alt: "SkillBot: from job title to the skills it needs: From a job title to the skills it needs. By Malav Naik, malavnaik.com" }
category: genai
meta: "LLMs · Knowledge graphs · MSc research"
tagline: "From a job title to <em>the skills it needs</em>."
stats:
  - { claim: precision, label: "of suggested skills are in the real job ad" }
  - { claim: ads, label: "real job ads in the leave-one-out test" }
try_url: "https://huggingface.co/spaces/Malavnaik/skillbot-skills-explorer"
code_url: https://github.com/malavnaik99/SkillBot-AI-Driven-Personalized-Learning-Platform
demo_url: https://huggingface.co/spaces/Malavnaik/skillbot-skills-explorer
tech: [Python, LLMs, Knowledge graphs, Prompt engineering, sentence-transformers, transformers.js, Hugging Face, GitHub Actions]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What is SkillBot?"
    a: "My MSc project at the National College of Ireland: a chatbot that recommends skills and learning paths by combining a fine-tuned GPT-3.5 model, a knowledge graph of about 2.3 million facts and prompt templates. The thesis reports 87% recommendation accuracy in a study with 50 participants."
  - q: "What does the free skills explorer do?"
    a: "Type a job title and it shows the 10 skills most often asked for in similar real job ads. It runs free in your browser, using a small open model (all-MiniLM-L6-v2) over 1,167 public job ads."
  - q: "How well does the skills explorer work?"
    a: "In a leave-one-out test on 1,167 job ads, 48% of its suggested skills were in the real ad: about 5 of 10. Most of the gain came from cleaning the data: merging spelling variants of the same skill took it from 31% to 48%."
  - q: "Why does this page show both 87% and 48%?"
    a: "They come from two different systems and two different tests, so they can't be compared. 87% is the recommendation accuracy my thesis reports for the full MSc chatbot, in a study with 50 participants. 48% is the share of the free explorer's suggested skills that were in the real job ad, tested on 1,167 ads from the job title alone."
  - q: "What are the skills explorer's limits?"
    a: "It covers only five job areas (IT, finance, sales, HR and business development), so a title like \"nurse\" will struggle. The skill lists were extracted by software, not people, and 48% is slightly optimistic because the settings were chosen with the same test."
  - q: "Can I see the code?"
    a: "The [GitHub repository](https://github.com/malavnaik99/SkillBot-AI-Driven-Personalized-Learning-Platform) holds the thesis, the data exploration, an early prototype and the skills explorer (in `skills-explorer/`). The code of the full MSc system isn't public."
# Case study layout, short version (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: GenAI research
lede: "My MSc project, rebuilt small enough to run free in a browser: type a job title and see the skills real ads ask for."
buttons:
  - { label: "Try it", url: "#try-it" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/SkillBot-AI-Driven-Personalized-Learning-Platform" }
  - { label: "MSc thesis", url: "https://norma.ncirl.ie/9439/" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "MSc 2025, browser version October 2026" }
  - { k: Stack, v: "Python, GPT-3.5, Neo4j (thesis); sentence-transformers, transformers.js (browser)" }
  - { k: Data, v: "1,167 public job ads, five job areas (CC BY-SA 4.0)" }
results:
  - { claim: precision, label: "of the browser version's suggested skills are in the real job ad" }
  - { claim: before_cleaning, label: "before I cleaned the data. The model was not what held it back" }
  - { claim: ads, label: "job ads, each hidden once and guessed from its title" }
system:
  - { name: Keep, text: "Only the job title, its area and its skills from each ad", when: "1,167 ads" }
  - { name: Clean, text: "Merge skills spelled differently, such as SQL and sql", when: "5,774 to 4,984 skills" }
  - { name: Match, text: "Find the 25 ads whose titles mean something similar", when: "in the browser" }
  - { name: Suggest, text: "Count their skills, add those typical of the job area, show ten", when: "no server" }
decisions:   # checked against skills-explorer/ in the project's repository on 22 Dec 2026
  - what: "Rebuild it small, not host the original"
    why: "The MSc system needs paid AI services and servers. This version runs in the visitor's browser for nothing."
    cost: "It only suggests skills. The chat, the courses and the knowledge graph are not in it."
  - what: "Leave out the job descriptions"
    why: "They are text scraped from job ads, and the demo doesn't need them."
    cost: "It has to guess from the title alone, which says little."
  - what: "Merge skills by spelling only"
    why: "Treating capital and small letters as one skill is safe and easy to check."
    cost: "\"Excel\" and \"MS Excel\" still count as two different skills."

---
## What do I need to learn for this job?
People who want to change or grow their career keep asking the same question. Course catalogues and job ads live in separate places, so the answer is usually guesswork.

## The MSc project
For my MSc in Data Analytics at the National College of Ireland, I designed and evaluated **SkillBot**, a chatbot that recommends skills and learning paths. As described in [my thesis](https://norma.ncirl.ie/9439/), it combined:

- a **GPT-3.5 model fine-tuned** on 15,000 skill-related conversations,
- a **knowledge graph** of about 2.3 million facts linking jobs, skills and courses (with TransE embeddings, stored in Neo4j), and
- **prompt templates** that feed the graph's context, the user's profile and the chat history into each answer.

**Reported in the thesis**, from a study with 50 participants: 87% recommendation accuracy, an F1-score of 84%, and a usability score (SUS) of 86/100. That 87% and the 48% at the top of this page come from [two different systems and two different tests](#two-numbers).

*The code of that full system isn't public. The [GitHub repository](https://github.com/malavnaik99/SkillBot-AI-Driven-Personalized-Learning-Platform) holds the thesis, the data exploration and an early prototype notebook, so the numbers above can only be checked in the thesis itself.*

## The browser version
{% include study/system.html %}

## Decisions and trade-offs
{% include study/decisions.html %}

## What the results say
I hid each of the 1,167 ads in turn and asked the tool to suggest 10 skills from the ad's **title alone**, using only the other ads:

| Method | Suggested skills that were in the real ad |
|---|---|
| First version (before merging spellings) | 31% |
| Most common skills of the ad's area* | 47% |
| **Skills explorer** (similar ads + their area) | **48%** |

*This one cheats a little: it is told the job's area, which a title alone doesn't give you.

**Cleaning beat modelling.** Merging spelling variants took it from 31% to 48%. Matching similar ads added one point over simply listing the area's most common skills.

## Try it
Type a job title and see the skills most often asked for. Nothing you type is sent anywhere.

<p class="actions"><button class="btn" type="button" id="load-demo">Load the demo (downloads about 25 MB, once)</button> <a href="https://huggingface.co/spaces/Malavnaik/skillbot-skills-explorer">Open it on Hugging Face</a></p>
<div id="demo-box"></div>
<script>
document.getElementById('load-demo').onclick = function () {
  this.disabled = true;
  document.getElementById('demo-box').innerHTML = '<iframe src="https://malavnaik-skillbot-skills-explorer.static.hf.space" title="SkillBot skills explorer demo" width="100%" height="760" style="border:1px solid var(--line);border-radius:8px" loading="lazy"></iframe>';
};
</script>

## Why two numbers, 87% and 48%? {#two-numbers}
They measure different things, so they can't be compared:

| Question | MSc system | Free skills explorer |
|---|---|---|
| **What it is** | A chatbot: fine-tuned GPT-3.5 plus a knowledge graph | A small open model that runs in your browser |
| **How it was tested** | A study with 50 participants: suggested skills compared with a correct list for each case | 1,167 real job ads: 10 skills guessed from the job title alone, then compared with the hidden ad |
| **Result** | **87%** recommendation accuracy | **48%** of suggested skills in the real ad |
| **Can you try it?** | No, the numbers are only in [the thesis](https://norma.ncirl.ie/9439/) | Yes, in the demo above |

I lead with 48% because it belongs to the version you can use and check yourself.

## Limits
- **Five job areas only:** IT, finance, sales, HR and business development. Try "nurse" and it will struggle.
- **It finds about 28%** of the skills each ad lists.
- **48% is slightly optimistic,** because I chose the final settings with the same test.
- **The skill lists were extracted by software,** not people.

## Evidence
- [MSc thesis in the college's library](https://norma.ncirl.ie/9439/)
- [Skills explorer on Hugging Face](https://huggingface.co/spaces/Malavnaik/skillbot-skills-explorer)
- [Code on GitHub](https://github.com/malavnaik99/SkillBot-AI-Driven-Personalized-Learning-Platform) (the browser version is in `skills-explorer/`)
- Data: [job-skill-set](https://huggingface.co/datasets/batuhanmtl/job-skill-set) by Batuhan Mutlu, built from [LinkedIn Job Postings](https://www.kaggle.com/datasets/arshkon/linkedin-job-postings) by Arsh Koneru, both under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
