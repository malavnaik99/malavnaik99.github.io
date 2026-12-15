---
id: 17
title: "Fine-Tuning vs RAG: A Decision Guide from a Project That Used Both"
seo_title: "Fine-Tuning vs RAG: A Decision Guide"
slug: fine-tuning-vs-rag
description: "Fine-tuning changes how a model behaves; retrieval changes what it knows. When to use each, and when to combine them."
series: genai
tags: [llm, rag, finetuning, ai]
image: "/images/malav-naik-google-ireland-world-map-pointing.jpg"
image_alt: "Malav Naik pointing at the Google Ireland moss world map wall"
week: 9
platforms: [blog, devto, medium, linkedin]
canonical_url: "https://malavnaik.com/blog/fine-tuning-vs-rag/"
status: "ready"
linkedin_intro: "\"Should we fine-tune or use RAG?\" For SkillBot I used both, and the clearest lesson was that they solve different problems: retrieval changes what the model knows, fine-tuning changes how it behaves. Retrieval alone gave correct facts in an inconsistent shape; fine-tuning alone gave a nice shape with invented facts. Here's when to use each, and a checklist for deciding."
---

![Malav Naik pointing at the Google Ireland moss world map wall – Fine-Tuning vs RAG: A Decision Guide from a Project That Used Both](/images/malav-naik-google-ireland-world-map-pointing.jpg){: width="1512" height="1512"}

"Should we fine-tune or use RAG?" is one of the most common questions in applied AI. For SkillBot I used both, and the clearest lesson was that they solve different problems.

## The one-line version

- **RAG changes what the model knows** at answer time, by giving it relevant information.
- **Fine-tuning changes how the model behaves**: its style, format, and the kinds of tasks it's good at.

## When RAG is the right tool

Choose retrieval when:

- Your knowledge **changes often** (prices, policies, documentation).
- You need **citations** or traceability back to a source.
- The knowledge is **large**, far more than fits in a prompt.
- You need to **control access**, showing each user only what they're allowed to see.

Updating a RAG system means updating documents, not retraining a model.

## When fine-tuning is the right tool

Choose fine-tuning when:

- You need a **consistent output format** the base model struggles with.
- You want a **specific tone or style** applied every time.
- You're doing a **narrow, repetitive task** (classification, extraction) where a smaller tuned model could replace a larger general one.
- Long prompts with many examples are getting **expensive or slow**.

Fine-tuning is a poor way to teach facts. Models can absorb some knowledge from training, but it's hard to update and impossible to cite.

## Using both

In SkillBot:

- The **knowledge graph plus retrieval** supplied the facts: which skills connect to which roles.
- **Fine-tuning** taught the model to answer in a consistent structure and to stick to the provided context.

Retrieval alone gave correct facts in an inconsistent shape. Fine-tuning alone gave a nice shape with invented facts. Together they gave both.

## A decision checklist

1. Try prompting a strong base model first. It's often enough.
2. If answers lack knowledge, add retrieval.
3. If answers have the knowledge but the wrong behaviour, try better prompts and examples.
4. If that's still not enough, or too costly, fine-tune.
5. Evaluate at every step, so you know which change actually helped.

Start simple. Add complexity only when your evaluation tells you it's needed.
