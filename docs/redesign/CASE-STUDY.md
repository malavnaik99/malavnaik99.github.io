# Writing a case study (Phase 3, Dec 2026)

Full version (flagships): copy `_projects/dublin-bikes-pipeline.md`. Short version (everything else): copy `_projects/gmail-auto-reply.md`,
with three results or none, and only the sections that have something real in them.

Add `layout: study` and `wide: true` to the project's front matter, then:

| Field | What it is | Required |
|---|---|---|
| `kind` | Short type shown after "Work /" | yes |
| `lede` | One or two sentences under the title | yes |
| `buttons` | `label`, `url`; the first is the main button | yes |
| `facts` | `k`, `v` pairs beside the title: role, dates, stack, data | yes |
| `results` | Up to four figures: `value` + `label`, or `pipeline:` (a key of `_data/pipeline.json`, optional `of:` and `as_of: true`), or `lab:` (a key of `_data/automation.json`) | if measured |
| `visual` | `groups`, `stations` or `law`: makes the project a flagship on /work/ with that picture | flagships |
| `system`, `system_note` | Steps (`name`, `text`, `when`), shown where the text has `{% include study/system.html %}` | if used |
| `decisions` | `what`, `why`, `cost`, shown by `{% include study/decisions.html %}` | if used |
| `incident` | `unit`, `expected`, `days`, `caption`, `events`, shown by `{% include study/incident.html %}` | if used |

The Markdown below it is the story. Every `##` heading joins the contents list by itself. Order: problem, system, decisions,
testing, results, demo, what broke, limits, evidence. Questions and sources are added at the end from `faq` and `sources`.

Rules:
- Leave a section out rather than pad it. No incident section unless something really broke.
- Every number has a row in `docs/METRIC_SOURCES.md`. Read it from a data file if one exists; otherwise date it.
- Every decision states its cost, and is checked against the project's code.
- The other fields (`stats`, `oneline`, `category`, `order`) feed the Work page; see MAINTENANCE.md.
