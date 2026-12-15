---
id: 2
title: "SkillBot: Combining a Fine-Tuned GPT-3.5 with a 2.3M-Triple Knowledge Graph"
seo_title: "SkillBot: Fine-Tuned GPT-3.5 + Knowledge Graph"
slug: skillbot-llm-knowledge-graph
description: "How I built a skill-recommendation chatbot that grounds an LLM in a knowledge graph, and what the architecture looks like."
series: genai
tags: [ai, llm, knowledgegraph, rag]
image: "/images/og/skillbot-llm-knowledge-graph.png"
image_alt: "SkillBot: Combining a Fine-Tuned GPT-3.5 with a 2.3M-Triple Knowledge Graph: How I built a skill-recommendation chatbot that grounds an LLM in a knowledge graph, and what the architecture looks like. By Malav Naik, malavnaik.com"
week: 1
platforms: [blog, devto, medium, linkedin]
canonical_url: "https://malavnaik.com/blog/skillbot-llm-knowledge-graph/"
status: ready
---

![SkillBot: Combining a Fine-Tuned GPT-3.5 with a 2.3M-Triple Knowledge Graph: How I built a skill-recommendation chatbot that grounds an LLM in a knowledge graph, and what the architecture looks like. By Malav Naik, malavnaik.com](/images/og/skillbot-llm-knowledge-graph.png){: width="1200" height="630"}

For my MSc at the National College of Ireland I built [SkillBot](https://malavnaik.com/projects/skillbot/), a chatbot that recommends skills to learn based on where someone is in their career. The interesting part wasn't the chat interface. It was making a language model give answers grounded in facts rather than confident guesses.

## The problem

Ask a general-purpose LLM "What should I learn to move from data analyst to data engineer?" and you'll get a plausible list. Ask it which skills connect to which roles, and why, and it starts inventing relationships. For career advice, plausible but wrong is worse than no answer.

## The architecture

As described in [my thesis](https://norma.ncirl.ie/9439/), SkillBot has three parts:

1. **A knowledge graph** of about 2.3 million facts linking jobs, skills and courses, stored in Neo4j, with TransE embeddings.
2. **Prompt templates** that feed the graph's context, the user's profile and the chat history into each answer.
3. **A GPT-3.5 model fine-tuned** on 15,000 skill-related conversations, which writes the answer.

The flow for each question:

```
user question + profile + chat history
  -> relevant facts from the knowledge graph
  -> prompt template combines them
  -> fine-tuned GPT-3.5 writes the answer
```

## Why a knowledge graph and not just documents?

Career data is relational. "Data engineer requires SQL, which is also required by analytics engineer" is a graph fact. A graph can also answer path questions ("what's the shortest route from my skills to this role?") that plain document retrieval handles badly.

## Why fine-tune as well?

Retrieval gave the model the right facts. Fine-tuning taught it to answer in a consistent structure and to stick to the context it was given. The two techniques solve different problems, which I cover in [Fine-Tuning vs RAG](https://malavnaik.com/blog/fine-tuning-vs-rag/).

## Results

I compared SkillBot's suggested skills with a correct list for each case. In a study with 50 participants, my thesis reports **87% recommendation accuracy**, an F1-score of 84% and a usability score (SUS) of 86/100. [How I measured it](https://malavnaik.com/blog/rag-87-percent-recommendation-accuracy/) explains the method, because a number like 87% means nothing without it.

## What I'd do differently

- Build the evaluation set on day one, before the pipeline.
- Log every retrieved subgraph alongside the answer, so failures are easy to trace.
- Try smaller open models. Not every grounded-QA task needs a large model. My later [free rebuild](https://malavnaik.com/projects/skillbot/) runs a small open model in the browser.

If you're building something similar, I'm happy to compare notes.
