---
id: 6
title: "RAG Took My Chatbot to 87% Recommendation Accuracy. Here's How I Measured It"
seo_title: "RAG to 87% Recommendation Accuracy"
slug: rag-87-percent-recommendation-accuracy
description: "A headline accuracy number is meaningless without the method. This is the evaluation setup behind SkillBot's results."
series: genai
tags: [rag, llm, evaluation, ai]
image: "/images/og/rag-87-percent-recommendation-accuracy.png"
image_alt: "RAG Took My Chatbot to 87% Recommendation Accuracy: A headline accuracy number is meaningless without the method. This is the evaluation setup behind SkillBot's results. By Malav Naik, malavnaik.com"
week: 3
platforms: [blog, devto, medium, linkedin]
canonical_url: "https://malavnaik.com/blog/rag-87-percent-recommendation-accuracy/"
status: ready
---

![RAG Took My Chatbot to 87% Recommendation Accuracy: A headline accuracy number is meaningless without the method. This is the evaluation setup behind SkillBot's results. By Malav Naik, malavnaik.com](/images/og/rag-87-percent-recommendation-accuracy.png){: width="1200" height="630"}

For my MSc, I built [SkillBot](https://malavnaik.com/projects/skillbot/), a chatbot that grounds a fine-tuned GPT-3.5 model in a knowledge graph of about 2.3 million facts. With retrieval-augmented generation (RAG) in place, my [thesis](https://norma.ncirl.ie/9439/) reports 87% recommendation accuracy and an F1-score of 84%, in a study with 50 participants.

Numbers like that get shared a lot in AI posts, usually without the method. So here's the method, including its limits.

## Step 1: Say exactly what the number measures

"Accuracy" on its own means nothing. For SkillBot, recommendation accuracy means this: for each case, I compared the skills SkillBot suggested with a correct list of skills for that case.

The F1-score sits next to it for a reason. It balances two questions: how many of the suggested skills were right, and how many of the right skills were suggested. A system can look accurate by suggesting very little, and F1 catches that.

## Step 2: Fix the test questions before tuning

I wrote a fixed set of test questions before improving the system, and **didn't change them while tuning it.** If you tune against your test set, you end up measuring how well you fitted the test, not how good the system is.

## Step 3: Check what the answers say, claim by claim

A good list of skills can still come with a wrong explanation. So I also broke answers into individual claims and checked each one against the knowledge graph:

- **Supported**: the graph contains the relationship.
- **Unsupported**: the graph doesn't contain it. For this purpose, that's a hallucination.
- **Not checkable**: general advice like "practise regularly", which the graph can't confirm or deny.

## Step 4: Compare against a version without retrieval

A score only means something next to an alternative. The thesis compared SkillBot with a version that had no knowledge graph behind it. That comparison is what shows how much retrieval added. Without it, 87% could just as well have come from the base model.

## Step 5: Read the failures

The answers that failed taught me more than the ones that passed. My clearest example comes from a later, smaller rebuild: a free [skills explorer](https://malavnaik.com/projects/skillbot/) that suggests the 10 skills most often asked for in similar real job ads.

Its biggest problem wasn't the model. The skill lists were spelled inconsistently ("SQL", "sql"), so one skill was counted as several. Merging the spelling variants took it from 31% to 48% of suggested skills appearing in the real ad, in a leave-one-out test on 1,167 job ads.

Two cautions about that number. It's a different test from the thesis, so 48% and 87% can't be compared. And it's slightly optimistic, because I chose the final settings with the same test. The lesson still holds: the biggest gain came from cleaning the data, not from changing the model.

## The limits

- The knowledge graph is the ground truth for the claim check, so a wrong fact in the graph counts as "supported".
- Splitting answers into claims involves judgement; someone else might split them differently.
- The test questions were mine, so they reflect the questions I thought to ask.
- 50 participants is a small study.

## The takeaway

When you see "X% accuracy" for an LLM system, ask: accuracy on what, measured how, against which alternative? If you're building RAG, write your evaluation before your pipeline. It changes every decision after it.
