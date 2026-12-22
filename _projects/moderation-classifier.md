---
title: "Content moderation classifier + fairness check"
summary: "A toxicity classifier fine-tuned on 300,000 public comments and tested on 180,488 more, with review-queue thresholds, a prevalence estimate and a fairness check by identity group – plus a demo that runs in your browser."
problem: "A single accuracy number can't say where to draw the line, how much lands on human reviewers, or whether a model is fair."
approach: "Trained a TF-IDF baseline and fine-tuned DistilBERT on 300,000 public comments (from Civil Comments, which has 1.8 million), set two threshold policies, simulated a review queue and checked false-positive rates by identity group."
result: "ROC-AUC 0.957; 36.6% of toxic comments auto-actioned at ≥ 90% precision; harmless comments wrongly flagged cut from 12.8% to 9.6%, among comments checked for identity."
resume: "Fine-tuned DistilBERT on 300,000 public comments and tested it on 180,488 others: ROC-AUC 0.957, against 0.941 for a simple baseline. Checked false flags for 11 identity groups, which showed a gap the headline score hides. Python, PyTorch, scikit-learn, Hugging Face."   # shown on /resume/ and in its PDF
description: "A DistilBERT content moderation classifier by Data & GenAI Engineer Malav Naik on Civil Comments, with threshold policies, a review queue and fairness checks."
order: 1
# Project row (home page and /work/)
oneline: "A toxicity classifier fine-tuned on 300,000 public comments, with review thresholds and a fairness check by identity group."
icon: /images/icons/moderation-classifier.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/moderation-classifier.png, width: 1200, height: 630, alt: "Content moderation classifier + fairness check: A toxicity classifier with a fairness check by identity group. By Malav Naik, malavnaik.com" }
category: genai
meta: "Machine learning · DistilBERT · scikit-learn"
tagline: "A toxicity classifier with a <em>fairness check</em> by identity group."
stats:
  - { claim: rocauc, label: "ROC-AUC on 180,488 held-out comments" }
  - { claim: auto_action, label: "of toxic comments auto-actioned at ≥ 90% precision" }
  - { claim: false_flags, label: "of harmless comments wrongly flagged, among those checked for identity. Baseline: 12.8%" }
try_url: "/labs/#sandbox-moderation"
code_url: https://github.com/malavnaik99/moderation-classifier
demo_url: https://huggingface.co/spaces/Malavnaik/moderation-classifier-demo
tech: [Python, scikit-learn, PyTorch, DistilBERT, Kaggle, Hugging Face, ONNX, transformers.js]
# Questions, shown at the end of the page and as FAQPage schema (_includes/faq.html). Only facts already on this page.
faq:
  - q: "What does the content moderation classifier do?"
    a: "It scores public comments for toxicity and turns the scores into the decisions a trust & safety team makes: what to act on automatically, what to send to human review, and whether the model treats comments about different identity groups fairly. It was fine-tuned on 300,000 public news-site comments from the Civil Comments dataset, which has 1.8 million, and tested on 180,488 others."
  - q: "What tools does it use?"
    a: "Python, scikit-learn for a simple TF-IDF and logistic regression baseline, and DistilBERT fine-tuned with PyTorch on Kaggle's free GPU. The model is published on Hugging Face, and a compressed ONNX copy runs in the browser with transformers.js."
  - q: "How well does it work?"
    a: "On 180,488 held-out test comments it scores a ROC-AUC of 0.957 and auto-actions 36.6% of toxic comments at 90% precision or better. Among comments that raters checked for identity, it wrongly flags 9.6% of the harmless ones, down from 12.8% with the baseline."
  - q: "Is the model fair?"
    a: "It is fairer than the baseline for every identity group measured, but not fair enough: harmless comments that mention some groups are still flagged up to 3.7 times as often as average. The next step is more harmless training examples for those groups, with each group's false-positive rate tracked separately."
  - q: "Can I try it or see the code?"
    a: "Yes. The [Labs sandbox](/labs/#sandbox-moderation) shows the real results at every threshold, the [demo on Hugging Face](https://huggingface.co/spaces/Malavnaik/moderation-classifier-demo) runs the model in your browser, and the code is [on GitHub](https://github.com/malavnaik99/moderation-classifier)."
visual: groups   # makes it a flagship on /work/, with this picture (_includes/project-card.html)
# Case study layout (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Machine learning
lede: "It ranks toxic comments well. Then I checked who it gets wrong, and the headline score turned out to hide the real problem."
buttons:
  - { label: "Move the threshold", url: "#try-it" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/moderation-classifier" }
  - { label: "Model card", url: "https://huggingface.co/Malavnaik/civil-comments-distilbert-moderation" }
facts:
  - { k: Role, v: "Designed and built by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Built, v: "October 2026" }
  - { k: Stack, v: "Python, PyTorch, DistilBERT, scikit-learn, ONNX, transformers.js" }
  - { k: Data, v: "Civil Comments, 1.8 million news-site comments (CC0)" }
results:
  - { claim: rocauc, label: "ROC-AUC on 180,488 unseen comments. The simple baseline scored 0.941" }
  - { claim: auto_action, label: "of toxic comments caught automatically at 90% precision. Baseline: 30.9%" }
  - { claim: false_flags, label: "of harmless comments wrongly flagged, among those checked for identity. Baseline: 12.8%" }
  - { claim: worst_group, label: "the average false-flag rate for the worst-affected group. This is the problem still open" }
system:
  - { name: Split, text: "80% to train, 10% to set thresholds, 10% to test, with a fixed random seed", when: "1.8 million comments" }
  - { name: Train, text: "A simple word-count baseline, and DistilBERT, which reads words in context", when: "free Kaggle GPU" }
  - { name: Set limits, text: "Two thresholds: act automatically, or send to a person", when: "validation set only" }
  - { name: Measure, text: "Review workload, how common toxicity is, and false flags by group", when: "180,488 test comments" }
  - { name: Publish, text: "The model, its card, and a compressed copy that runs in the browser", when: "Hugging Face" }
decisions:   # checked against kaggle/notebook.py, hf/make_card.py and the published model card on 22 Dec 2026
  - what: "Two thresholds, not one"
    why: "Wrongly removing a comment is costly, so the model acts alone only where it is at least 90% precise. People check the rest."
    cost: "To catch 80% of toxic comments it has to flag a lot: 46 of every 100 it flags are harmless."
  - what: "300,000 training comments, not 1.4 million"
    why: "That is what one pass on the free GPU allowed. The whole project cost nothing to train."
    cost: "One run and no tuning. More data or a second pass might do better, and I haven't tested it."
  - what: "Run the demo in the visitor's browser"
    why: "Nothing anyone types leaves their device, and there is no server to pay for."
    cost: "A 67 MB download, and the compressed model decides differently on 2.8% of 2,000 test comments."
  - what: "Leave out severe toxicity"
    why: "Only about three comments in the test set carry that label, too few to measure anything."
    cost: "The rarest and worst category has no score, so the model can't claim to find it."
---
*Content warning: the training data is real toxic comments. Nothing on this page quotes them. This is a portfolio demo, not a production moderation system.*

## A score is not a decision
A moderation model gives every comment a score. The hard questions come after that. Where do you draw the line? How much work lands on human reviewers? How much harmful content is really out there? And **is the model fair to everyone?** A single "accuracy" number answers none of these.

## The system
Two models learn from the same public data and are measured the way a trust and safety team would measure them.

{% include study/system.html %}

## Decisions and trade-offs
{% include study/decisions.html %}

## Which data was used for what

| Data | Comments | Used for |
|---|---|---|
| Whole dataset | 1.8 million | Nothing was trained on all of it |
| Training, simple baseline | 1.4 million | Learning (80% of the dataset) |
| Training, DistilBERT | **300,000** | Fine-tuning (a random part of those 1.4 million) |
| Validation | about 180,000 | Choosing the two thresholds |
| Test | **180,488** | Every result on this page |

## How it is tested
- **Unseen comments.** Every result comes from 180,488 comments that neither model saw in training. The thresholds were chosen on a separate set.
- **Repeated.** A second notebook scored the same test comments again with the published model and got the same ROC-AUC, 0.957.
- **An outside score.** A late submission to the original Kaggle competition scored **0.915** on its bias-aware measure. The competition is closed, so there is no ranking.
- **The browser copy.** It made the same publish, review or auto-action decision as the full model on 97.2% of 2,000 test comments.

## What the results say
On the test comments, of which 8.0% are toxic:

| Measure | Simple baseline | DistilBERT |
|---|---|---|
| How well it ranks comments (ROC-AUC, 1 = perfect) | 0.941 | **0.957** |
| Toxic comments auto-actioned at ≥ 90% precision | 30.9% | **36.6%** |
| Comments sent to human review (to catch ~80% of toxic ones) | 10.7% | **8.5%** |
| Harmless comments wrongly flagged (all comments checked for identity) | 12.8% | **9.6%** |

**Counting flags is a bad way to measure harm.** At the review threshold the model flags 11.7% of comments, but only 8.0% are toxic. A random sample of 1,000 comments estimates 7.4% (95% interval 5.9 to 9.2%), which contains the true figure.

### Who it gets wrong
{% include home/groups.html %}

DistilBERT is fairer than the baseline for every group. But a harmless comment that mentions Black people is still flagged 3.7 times as often as the average.

<details markdown="1"><summary>All groups, as a table</summary>

| Comment mentions | Simple baseline | DistilBERT |
|---|---|---|
| (all identity-annotated comments) | 12.8% | 9.6% |
| Black | 49.6% | 35.6% |
| white | 44.3% | 31.0% |
| gay or lesbian | 38.6% | 29.9% |
| Muslim | 37.2% | 25.8% |
| transgender | 31.6% | 24.5% |
| psychiatric or mental illness | 29.6% | 24.0% |
| Jewish | 23.8% | 16.0% |
| male | 20.9% | 14.6% |
| female | 19.7% | 14.0% |
| Asian | 14.2% | 8.8% |
| Christian | 12.4% | 8.2% |

</details>

## Try it
Move the threshold and watch the trade-off: a stricter line sends less to reviewers and misses more.

{% include sandbox-moderation.html %}

To test your own words, load the real model. It runs in your browser, and nothing you type is sent anywhere.

<p class="actions"><button class="btn" type="button" id="load-demo">Load the demo (downloads about 70 MB, once)</button> <a href="https://huggingface.co/spaces/Malavnaik/moderation-classifier-demo">Open it on Hugging Face</a></p>
<div id="demo-box"></div>
<script>
document.getElementById('load-demo').onclick = function () {
  this.disabled = true;
  document.getElementById('demo-box').innerHTML = '<iframe src="https://malavnaik-moderation-classifier-demo.static.hf.space" title="Moderation classifier demo" width="100%" height="760" style="border:1px solid var(--line);border-radius:8px" loading="lazy"></iframe>';
};
</script>

## What I learned
**What surprised me most:** harmless comments that simply *mention* a group get flagged far more often. With the simple model, half of the harmless comments mentioning "Black" were sent to review (50%), against 13% of harmless comments overall. The modern model shrank that gap, but it didn't close it. A single headline score (above 0.95 out of 1) hides this completely, so I would always break results down by group before trusting a moderation model.

**What I'd do next:** tackle that bias directly. I'd add more harmless training examples that mention these groups, track the false-positive rate for each group separately, and only call the model "better" when those gaps shrink.

## Limits
- **Not a like-for-like race.** The baseline learned from about 1.4 million comments and DistilBERT from 300,000, so the gap compares two approaches, not two models on equal data.
- **One place and time.** English comments on news sites from 2015 to 2017. Other platforms, languages and slang will score differently.
- **Labels are opinions.** A comment counts as toxic when at least half of its raters said so, and raters have biases too.
- **Some groups are missing.** I only report groups with at least 200 harmless test comments.

## Evidence
- [Kaggle notebook](https://www.kaggle.com/code/malavnaik/moderation-classifier-civil-comments), the full analysis from top to bottom
- [Model and model card on Hugging Face](https://huggingface.co/Malavnaik/civil-comments-distilbert-moderation)
- [Code on GitHub](https://github.com/malavnaik99/moderation-classifier), including the threshold sweep
- [How I built it: Content Moderation Fairness on 1.8M Comments]({{ '/blog/trust-safety-dashboard-public-data/' | relative_url }})
