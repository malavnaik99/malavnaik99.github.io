---
id: 20
title: "Evals Are the New Unit Tests: Why Every LLM Feature Needs an Evaluation Suite"
slug: evals-are-the-new-unit-tests
description: "Treat model evaluations like software tests: versioned, automated and run on every change."
series: genai
tags: [llm, evaluation, testing, ai]
image: "/images/malav-naik-palm-tree-garden.jpg"
image_alt: "Malav Naik in a blue shirt and sunglasses by a palm tree in a garden"
week: 10
platforms: [blog, devto, medium, linkedin]
canonical_url: "https://malavnaik.com/blog/evals-are-the-new-unit-tests/"
status: "ready"
linkedin_intro: "Software engineers wouldn't ship code without tests, yet many LLM features ship after someone tried a few prompts and said \"looks good\". Evals fix that: versioned, automated and run on every prompt or model change. Here's what an eval is, the three kinds of checks, how to build the set from real failures, and the traps to avoid."
---

![Malav Naik in a blue shirt and sunglasses by a palm tree in a garden – Evals Are the New Unit Tests: Why Every LLM Feature Needs an Evaluation Suite](/images/malav-naik-palm-tree-garden.jpg){: width="1280" height="1600"}

Software engineers wouldn't ship code without tests. Yet many LLM features ship after someone tried a few prompts and said "looks good". That works until a prompt tweak, model upgrade or new data source quietly breaks behaviour nobody re-checked.

Evaluations, or "evals", fix that. The major AI labs treat them as core infrastructure; OpenAI open-sourced its Evals framework in 2023, and model releases now routinely come with evaluation results. The same discipline works at any scale.

## What an eval is

An eval is a set of inputs, a way of producing outputs, and a way of scoring them. Just like a test suite:

| Unit tests | Evals |
|---|---|
| Inputs and expected outputs | Prompts and expected properties |
| Pass/fail assertions | Scores, often 0–1 |
| Run in CI | Run on every prompt or model change |
| Catch regressions | Catch quality regressions |

The difference is that LLM outputs vary, so evals usually measure rates ("92% of answers cite a source") rather than exact matches.

## Three kinds of checks

1. **Deterministic checks**: is the output valid JSON? Under 200 words? Does it contain a required field? Cheap and reliable. Use these wherever you can.
2. **Reference checks**: does the answer match a known correct answer, or contain the expected facts?
3. **Model-graded checks**: a second model judges qualities like relevance or faithfulness. Powerful, but the judge needs its own validation against human labels.

## Build the set from real failures

The best eval cases come from real problems. Every time a user reports a bad answer, add that case. Over time the suite becomes a record of every mistake the system must never repeat.

## Watch out for these traps

- **Overfitting to the eval**: if you tune prompts only against the eval set, scores rise while real-world quality doesn't. Keep a held-out set.
- **Averages hiding failures**: a 95% average can hide a category that scores 40%. Break results down by type.
- **Stale evals**: as usage changes, add new cases. An eval suite is never finished.

## Start small

Twenty good cases in a CSV and a script that scores them beat a sophisticated framework you never set up. Run it before every change. You'll be surprised how often "harmless" tweaks break something.
