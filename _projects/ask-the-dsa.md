---
title: "Ask the EU Digital Services Act"
summary: "Type a question in plain English and get the articles of the EU Digital Services Act that answer it, quoted and linked – a search demo that runs in your browser, tested on 25 questions."
problem: "People ask about the EU Digital Services Act in everyday words, while the law uses its own terms across 93 articles."
approach: "Split the official text into 482 chunks and compared keyword, semantic and hybrid search on 25 hand-written questions; the demo quotes the law only."
result: "The right article is in the top 3 for 84% of test questions (72% in the free browser version)."
resume: "Search by meaning over 482 passages of EU law that quotes the text and never writes its own answer. The right article is in the top three for 84% of 25 test questions, against 68% for keyword search. Python, sentence-transformers, BM25."   # shown on /resume/ and in its PDF
description: "Semantic search over the EU Digital Services Act by Malav Naik, Data & GenAI Engineer: keyword and semantic search compared on 25 hand-written questions."
order: 3
# Project row (home page and /work/)
oneline: "Ask a question in plain English and get the articles of the EU Digital Services Act that answer it, quoted and linked."
icon: /images/icons/ask-the-dsa.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/ask-the-dsa.png, width: 1200, height: 630, alt: "Ask the EU Digital Services Act: Ask in plain English, get the law's own words back. By Malav Naik, malavnaik.com" }
category: genai
meta: "Semantic search · sentence-transformers · BM25"
tagline: "Ask in plain English, get <em>the law's own words</em> back."
stats:
  - { claim: top3, label: "of test questions with the right article in the top 3" }
  - { claim: passages, label: "chunks of the official text searched" }
  - { claim: questions, label: "hand-written test questions" }
try_url: "/labs/#sandbox-dsa"
code_url: https://github.com/malavnaik99/eu-dsa-search
demo_url: https://huggingface.co/spaces/Malavnaik/ask-the-dsa
tech: [Python, BeautifulSoup, sentence-transformers, BM25, transformers.js, Kaggle, Hugging Face, GitHub Actions]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does Ask the EU Digital Services Act do?"
    a: "You type a question in plain English and it returns the three articles of the EU Digital Services Act most likely to answer it, each with the matching paragraph quoted and a link to the official text. It only quotes the law and never writes answers of its own, so it is not legal advice."
  - q: "Which search method works best?"
    a: "On 25 hand-written test questions, semantic search with the all-MiniLM-L6-v2 model put the right article in the top 3 for 84% of questions, against 68% for keyword search (BM25). A hybrid of the two ranked the right article first most often, for 56% of questions."
  - q: "Why doesn't it use AI to write the answer?"
    a: "A generated answer can sound confident and still be wrong about the law, while a quoted paragraph can always be checked. Quoting only also lets it run free in your browser."
  - q: "How accurate is the version in the browser?"
    a: "The compressed model in the browser finds the right article in the top 3 for 72% of the test questions, which is why it always shows three results with links. It struggles when several articles share the same words: asked for the \"maximum fine\", it finds the articles on penalties before Article 74, Fines."
  - q: "Can I try it or see the code?"
    a: "Yes. Try the [Labs sandbox](/labs/#sandbox-dsa) or the [demo on Hugging Face](https://huggingface.co/spaces/Malavnaik/ask-the-dsa). The code and evaluation are [on GitHub](https://github.com/malavnaik99/eu-dsa-search), and the split-up law is an [open dataset](https://huggingface.co/datasets/Malavnaik/eu-dsa-articles)."
visual: law   # makes it a flagship on /work/, with this picture (_includes/project-card.html)
# Case study layout (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Search and retrieval
lede: "Ask in everyday words and get the articles that answer, quoted and linked. It never writes an answer of its own."
buttons:
  - { label: "Compare the searches", url: "#try-it" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/eu-dsa-search" }
  - { label: "Open dataset", url: "https://huggingface.co/datasets/Malavnaik/eu-dsa-articles" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "October 2026" }
  - { k: Stack, v: "Python, BeautifulSoup, BM25, sentence-transformers, transformers.js" }
  - { k: Data, v: "Regulation (EU) 2022/2065, the official text (EUR-Lex)" }
results:
  - { claim: top3, label: "of 25 test questions had the right article in the top three. Keyword search: 68%" }
  - { claim: browser, label: "for the smaller model that runs free in the browser" }
  - { claim: articles, label: "articles, split into 482 searchable pieces that keep their number and link" }
  - { claim: generated, label: "answers written by AI. It only quotes the law" }
system:
  - { name: Fetch, text: "The official English text, saved once so every run uses the same copy", when: "21 October 2026" }
  - { name: Split, text: "One piece per paragraph, each with its article, title, chapter and link", when: "93 articles, 156 recitals" }
  - { name: Question, text: "25 questions in everyday words, each with the article that answers it", when: "before any search was built" }
  - { name: Compare, text: "Keyword, meaning-based and combined search on the same questions", when: "Kaggle notebook" }
  - { name: Ship, text: "The best one for a list of three, compressed to run in the browser", when: "about 23 MB" }
decisions:   # checked against build_corpus.py, eval/evaluate.py and space/embed.mjs on 22 Dec 2026
  - what: "Quote the law, never answer"
    why: "A generated answer can sound confident and still be wrong. A quoted paragraph with a link can always be checked."
    cost: "The reader has to do the last step and read three results."
  - what: "Meaning-based search, not the combined one"
    why: "The demo shows three articles, and this method had the right one in the top three most often: 84% against 80%."
    cost: "The combined search put the right article first more often, 56% against 52%."
  - what: "One piece per paragraph"
    why: "A result has to point to the exact paragraph. Paragraphs over 1,200 characters, like the definitions, are split into their points."
    cost: "A split point keeps only the first 200 characters of its introduction, so some context is lost."
  - what: "Run it in the browser"
    why: "Questions stay private and there is no server to pay for."
    cost: "The compressed model is weaker: 72% in the top three instead of 84%."
---
*Not legal advice. This demo only quotes the law and links to it; it never writes answers of its own.*

## The law speaks its own language
The EU's Digital Services Act (DSA) sets the rules for how online platforms handle illegal content, appeals, ads and transparency. It has 93 articles and 156 recitals. People who work in trust and safety need **the right article** fast, but they ask in everyday words ("can a platform take down my post without telling me why?"), while the law uses its own ("statement of reasons").

## The system
{% include study/system.html %}

The split-up law is an [open dataset](https://huggingface.co/datasets/Malavnaik/eu-dsa-articles) of 638 pieces. The search uses the 482 that come from articles; the recitals explain the law but don't set rules.

## Decisions and trade-offs
{% include study/decisions.html %}

## How it is tested
- **The questions came first.** I wrote them, with the right article for each, before building any search.
- **The text is checked.** Tests confirm that all 93 articles and 156 recitals are there, that none is empty, and that the definitions are split into their points.
- **The browser model is tested too,** on the same 25 questions, because it is not the same model.

## What the results say
How often the right article was found for the 25 questions:

| Measure | Keyword | Semantic | Hybrid |
|---|---|---|---|
| Ranked first | 48% | 52% | **56%** |
| In top 3 | 68% | **84%** | 80% |
| In top 5 | 72% | **92%** | 84% |
| MRR* | 0.599 | 0.675 | **0.701** |

*Mean reciprocal rank: 1 means the right article always came first.

<div class="st-figure hm-compare" role="group" aria-label="Right article in the top three, by question">
{% include home/compare.html %}
<p class="hm-note">Each square is one question, in the same order on both rows. Filled means the right article was in the top three.</p>
</div>

**They fail on different questions.** Meaning-based search found six that keyword search missed, and missed two that keyword search found.

### Where it fails
These are the four questions the 84% version got wrong:

| Question | Should find | Found first |
|---|---|---|
| What is the maximum fine the Commission can impose on a very large platform? | Article 74, Fines | Article 52, Penalties |
| Do platforms have to monitor everything users post? | Article 8, no general monitoring | Article 72, Monitoring actions |
| What should a platform do if it learns of a threat to someone's life? | Article 18, suspicions of criminal offences | Article 36, Crisis response mechanism |
| From what date does the regulation apply to all providers? | Article 93, entry into force | Article 2, Scope |

The pattern is clear: it matches the topic, not the role an article plays. "Monitor" leads to the article on how regulators monitor, not the one that says platforms don't have to.

## Try it
Pick one of the 25 questions and compare the two searches side by side.

{% include sandbox-dsa.html %}

To ask your own question, load the live search. Nothing you type is sent anywhere.

<p class="actions"><button class="btn" type="button" id="load-demo">Load the demo (downloads about 25 MB, once)</button> <a href="https://huggingface.co/spaces/Malavnaik/ask-the-dsa">Open it on Hugging Face</a></p>
<div id="demo-box"></div>
<script>
document.getElementById('load-demo').onclick = function () {
  this.disabled = true;
  document.getElementById('demo-box').innerHTML = '<iframe src="https://malavnaik-ask-the-dsa.static.hf.space" title="Ask the EU Digital Services Act demo" width="100%" height="760" style="border:1px solid var(--line);border-radius:8px" loading="lazy"></iframe>';
};
</script>

## Limits and next steps
- **25 questions is a small test.** One question is worth 4 points, and the 95% range around 84% runs from 65 to 94%. The lead over keyword search is promising, not proven.
- **It moves a little.** Run again in December 2026 with newer software, the browser model scored 76% instead of 72%: one more question right.
- **I wrote the questions.** People who work with the DSA would ask different ones, so that is the next test to run.
- **A small model.** A stronger one may do better. What matters is how much of that survives compression for the browser.

## Evidence
- [Kaggle notebook](https://www.kaggle.com/code/malavnaik/searching-the-eu-digital-services-act), the evaluation from top to bottom
- [Dataset](https://huggingface.co/datasets/Malavnaik/eu-dsa-articles) and [live demo](https://huggingface.co/spaces/Malavnaik/ask-the-dsa) on Hugging Face
- [Code on GitHub](https://github.com/malavnaik99/eu-dsa-search)
- [How I built it: I Built a Search Tool for the EU Digital Services Act, and Tested It First]({{ '/blog/searching-the-eu-digital-services-act/' | relative_url }})

*Source of the law: [EUR-Lex](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/eng), © European Union. Only the Official Journal text is authentic.*
