# Home page (Phase 2, Dec 2026)

Approved by Malav on 22 Dec 2026. Headline: "I build data pipelines and GenAI systems, and prove they work."
The page proves its own headline: every number on it is measured, and links to how.

| # | Section | Job | For |
|---|---|---|---|
| 1 | Hero | Who he is in five seconds; the threshold field lets visitors try the trade-off themselves | Everyone |
| 2 | Three results | 0.957, 84%, 15 tests, each with a comparison and "How it was measured" | Recruiters, managers |
| 3 | Five free tools | One row each: name, one line, one live figure. Moved here from section 10 on 24 Dec 2026, when all five became the flagship products | Users, recruiters |
| 4 | Selected work | Three projects with three different visuals, but the same facts (Problem, Built, Result, Stack) and the same links (case study, Labs, code) | Managers, peers |
| 5 | Three more | SkillBot, Automation Lab, Irish rents, and the link to all projects | Peers |
| 6 | Method | Six steps, each a check | Managers |
| 7 | Career | Three jobs and the MSc, newest first; own projects in a separate strip below | Recruiters |
| 8 | Labs | BREAK RSA; the project demos are linked from each project (nothing heavy loads here) | Peers |
| 9 | Apps and games | "Beyond the data.": four Android apps, each card a Google Play link, and one button to /work/?type=apps. After the engineering work on purpose, so it adds to it and never leads | Users, recruiters |
| 10 | Writing | Newest post from each of three series | Peers |
| 11 | Contact | One question, email, LinkedIn, résumé. The only contact block on this page | Recruiters |

Phase 2.1 (22 Dec 2026) put the method before the career, gave the three projects the same labels, moved own projects
out of the career list, merged the two products and made the footer compact.

## Rules

- The small square is the page's motif: one square is one comment, one question, one article of law or one test. Never decoration.
- Numbers come from data files (`_data/home.json`, `moderation_groups.json`, `pipeline.json`, `rent_summary.json`,
  `automation.json`), not typed. Exceptions, typed from their case studies: SkillBot 48% and 1,167 ads, 201,912 rents and 437 places.
- The field shows measured rates per 1,000 comments. Which exact square is toxic inside one step is a fixed shuffle: the
  results give counts per step, not single comments. The note under it says it is drawn from rates.
- Own projects are labelled as built outside the job. The employer's client is never named.
- Colours and type come from `../DESIGN_SYSTEM.md`. Square corners, no shadows, no motion that starts by itself.
- Labs demos, the game and the street map load on their own pages or on a click, never with this page. The bike map loads
  when a visitor gets near it.
- On touch screens, scrolling past the squares must never move the line; only a tap or a sideways drag does.
- On this page only, the footer has no contact block, because the contact band sits right above it.
