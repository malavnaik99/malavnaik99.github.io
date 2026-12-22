---
title: "Dublin bikes + weather data pipeline"
summary: "Saves every Dublinbikes station every 15 minutes. Every hour, dbt and DuckDB model and test the data and refresh a live dashboard – for €0."
problem: "The Dublinbikes feed only shows right now; questions about weather and time of day need history that can be trusted."
approach: "A collector every 15 minutes, then an hourly dbt + DuckDB run into an incremental star schema with automatic data tests, and a GitHub Issue if the data goes stale."
result: "Every station saved every 15 minutes, then modelled and tested every hour into a live dashboard and a public dataset, for €0."
resume: "Saves every station every 15 minutes. Every hour, dbt and DuckDB rebuild a star schema and run automatic data tests, and a GitHub Issue opens if the data goes stale. Runs for €0. Python, dbt, DuckDB, Parquet, GitHub Actions."   # shown on /resume/ and in its PDF
description: "A data pipeline by Malav Naik, Data & GenAI Engineer: a Python collector, a tested dbt and DuckDB star schema, and a live Dublinbikes dashboard."
order: 2
# Project row (home page and /work/)
oneline: "Saves every Dublinbikes station every 15 minutes; dbt and DuckDB model and test the data every hour, for €0."
icon: /images/icons/dublin-bikes-pipeline.svg   # 64×64, same style as the others in images/icons/
# Share preview (LinkedIn, X, messaging apps), made by scripts/make_og_images.py
image: { path: /images/og/dublin-bikes-pipeline.png, width: 1200, height: 630, alt: "Dublin bikes + weather data pipeline: Every Dublinbikes station, saved every 15 minutes and tested every hour. By Malav Naik, malavnaik.com" }
category: pipelines
meta: "Data pipeline · dbt · DuckDB"
status: Live
tagline: "Every Dublinbikes station, saved <em>every 15 minutes</em> and tested every hour."
stats:
  - { claim: tests, label: "automatic data tests, every hour" }   # read from the pipeline's run log at each deploy (_data/pipeline.json)
  - { claim: interval, label: "between snapshots of every station" }
  - { claim: cost, label: "to run, on free tiers only" }
try_url: "/labs/#sql"
code_url: https://github.com/malavnaik99/dublin-data-pipeline
tech: [Python, GitHub Actions, dbt, DuckDB, Parquet, Hugging Face Datasets, GBFS, Met Éireann]
# Dataset JSON-LD (see _includes/schema.html); points at the modelled tables on Hugging Face.
dataset:
  name: "Dublin bikes and weather: hourly star schema"
  description: "Every Dublinbikes station's bikes and free docks, collected every 15 minutes and joined with Met Éireann Dublin Airport weather, modelled every hour with dbt and DuckDB into a tested star schema (fct_station_hour, dim_station, dim_hour) and published as Parquet."
  url: https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts
  license: https://creativecommons.org/licenses/by/4.0/  # the dataset card's license (cc-by-4.0, set in transform.py of dublin-data-pipeline)
  place: "Dublin, Ireland"
  keywords: [Dublinbikes, bike sharing, weather, Dublin, GBFS, Met Éireann, dbt, DuckDB, Parquet]
  sources: [https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw]
# Shown at the end of the page, with FAQPage schema (_includes/faq.html, _includes/sources.html).
faq:
  - q: "Where does the Dublin Bikes data come from?"
    a: "Station data comes from the public Dublinbikes feed (GBFS), run by Dublin City Council and JCDecaux. Weather is Met Éireann's hourly observations at Dublin Airport."
  - q: "Is the Dublin Bikes data free to use?"
    a: "Yes. The Dublinbikes feed and Met Éireann's weather are both open data under CC BY 4.0, and my [raw snapshots](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw) and [modelled tables](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts) on Hugging Face are CC BY 4.0 too: reuse them with a credit and a link."
  - q: "How often is the data collected?"
    a: "Every Dublinbikes station is recorded every 15 minutes, and the Dublin Airport weather once an hour. Every hour dbt updates the modelled tables."
  - q: "How do you know the data is correct?"
    a: "Automatic data tests run every hour, each time the tables are rebuilt: keys unique and never empty, every fact linked to its dimensions, counts never negative, freshness (newest data under 2 hours old) and volume (at least 75% of the expected snapshots in the last day). If the data goes over 2 hours old, an hourly check on this site opens a GitHub Issue that says what broke and how to fix it."
  - q: "How much does the pipeline cost to run?"
    a: "€0. It runs on free tiers only: GitHub Actions for the jobs and Hugging Face for the data and dbt docs."
  - q: "Where can I see what the data shows?"
    a: "On the [Dublin Bikes statistics](/dublin-bikes/) page, which updates every month with the busiest stations, peak hours and the rain effect."
sources:
  # Both addresses are the ones dublin-data-pipeline's ingest.py reads (GBFS and WEATHER near its top).
  - name: "Dublinbikes GBFS feed (Dublin City Council / JCDecaux)"
    url: https://api.cyclocity.fr/contracts/dublin/gbfs/v3/gbfs.json
    note: "station bikes and free docks, every 15 minutes, CC BY 4.0"
  - name: "Met Éireann weather observations for Dublin"
    url: https://prodapi.metweb.ie/observations/dublin/today
    note: "hourly rain and weather, CC BY 4.0, \"Source: Met Éireann\""
  - name: "OpenStreetMap"
    url: https://www.openstreetmap.org/copyright
    note: "street map behind the station map, © OpenStreetMap contributors"
  - name: "My recorded snapshots on Hugging Face"
    url: https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw
    note: "every 15-minute snapshot the pipeline has saved, CC BY 4.0"
visual: stations   # makes it a flagship on /work/, with this picture (_includes/project-card.html)
# Case study layout (_layouts/study.html; every field is explained in docs/redesign/CASE-STUDY.md).
layout: study
wide: true
kind: Data pipeline
lede: "The city's feed only shows the present. This pipeline keeps the history, tests it every hour and publishes it as open data, for €0."
buttons:
  - { label: "Query the data", url: "#query-the-data" }
  - { label: "Code on GitHub", url: "https://github.com/malavnaik99/dublin-data-pipeline" }
  - { label: "dbt docs", url: "https://huggingface.co/spaces/Malavnaik/dublin-bikes-dbt-docs" }
facts:
  - { k: Role, v: "Designed, built and run by Malav Naik" }   # confirmed by Malav, 22 Dec 2026
  - { k: Collected, record: collection }   # these three lines come from _data/claims.yml
  - { k: "Modelled, tested", record: transformation }
  - { k: Covers, record: coverage }
  - { k: Stack, v: "Python, dbt, DuckDB, Parquet, GitHub Actions, Hugging Face" }
  - { k: Data, v: "Dublinbikes and Met Éireann, open data (CC BY 4.0)" }
results:   # claim: a number in _data/claims.yml
  - { claim: station_hours, label: "station-hours modelled, 16 October to", as_of: true }
  - { claim: tests_passed, of: tests, label: "data tests passed on the run of", as_of: true }
  - { claim: interval, label: "between snapshots of every station" }
  - { claim: cost, label: "a month, on free tiers only" }
system:
  - { name: Collect, text: "Every station's bikes and free docks, plus the Dublin Airport weather", when: "every 15 minutes" }
  - { name: Keep, text: "Raw Parquet files, split by date, only ever added", when: "Hugging Face" }
  - { name: Model, text: "Clean, summarise by hour, then build a star schema", when: "dbt + DuckDB, hourly" }
  - { name: Test, text: "Keys, links between tables, freshness and volume", when: "on every hourly run" }
  - { name: Publish, text: "Open tables, a run log and the live dashboard", when: "CC BY 4.0" }
system_note: "Outside the pipeline, a separate hourly check on this site opens a GitHub Issue if the data is more than 2 hours old. It says what broke and how to fix it."
decisions:   # checked against the code of dublin-data-pipeline on 22 Dec 2026
  - what: "A database file, not a server"
    why: "DuckDB runs inside the job and its file is stored between runs, so there is nothing to host or pay for."
    cost: "Every run downloads the full raw history and the last database file, so runs will slow down as the history grows."
  - what: "Recompute three hours, not everything"
    why: "Each run replaces only the last three hours. Running it twice gives the same table, which makes reruns safe."
    cost: "Data that arrives more than three hours late is missed until a full rebuild."
  - what: "An outside timer"
    why: "GitHub's own 15-minute schedule didn't fire once in its first hour. A free cron-job.org job starts the collector instead."
    cost: "One more service that can stop without saying so. In December it did."
  - what: "Volume is a warning, not a blocker"
    why: "After an outage the last 24 hours stay short for up to a day. Blocking on that froze the hourly tables."
    cost: "A slow loss of data needs someone to read the warning. A full stop is still caught within 2 hours."
incident:
  unit: "Snapshots saved per day, 14 to 21 December 2026"
  expected: 96
  days:   # counted from fct_station_hour.snapshots (one station, UTC days) on 22 Dec 2026
    - { label: "14 Dec", n: 97 }
    - { label: "15 Dec", n: 97 }
    - { label: "16 Dec", n: 91 }
    - { label: "17 Dec", n: 3 }
    - { label: "18 Dec", n: 6 }
    - { label: "19 Dec", n: 5 }
    - { label: "20 Dec", n: 6 }
    - { label: "21 Dec", n: 62 }
  caption: "Snapshots saved per day. A full day is about 96. Around 400 are missing from 16 to 21 December, and they can't be recovered, because the feed keeps no history."
  events:   # times in UTC: commits d6774d2 and aa517a8 in dublin-data-pipeline, issues 84, 98 and 101 in this repo
    - { when: "2 Nov", what: "The feed failed three runs in a row. The collector paused itself, as designed, and its timer was switched off. I added retries for short outages." }
    - { when: "16 Dec, 22:15", what: "The feed went down for about 25 minutes, longer than the retries. After three failed runs the collector paused itself again." }
    - { when: "17 Dec, 00:14", what: "The hourly check on this site opened an issue. Visitors saw the last saved snapshot, labelled as saved." }
    - { when: "17 Dec, 15:17", what: "First fix: when the feed is down, skip that snapshot instead of failing the run." }
    - { when: "18 Dec, 20:24", what: "Second fix: the collector can no longer pause itself. The outside timer had also stopped, most likely because its calls kept failing." }
    - { when: "21 Dec, 09:31", what: "With the timer back on, snapshots were running every 15 minutes and the last issue closed." }
---
{%- assign nov = site.data.bikes["2026-11"].rain -%}
## The feed only shows now
Dublinbikes publishes how many bikes are at each station at this moment, and nothing else. To ask **how weather and time of day change how many bikes are free**, you need a history that was collected reliably and can be trusted. Nobody can go back and collect it later.

## The system
Raw snapshots are never overwritten, so every table can be rebuilt from the start.

{% include study/system.html %}

The star schema is small on purpose: `fct_station_hour` holds one row per station per hour, `dim_station` describes the stations, and `dim_hour` holds local time, weekday and that hour's weather. The [dbt docs and lineage graph](https://huggingface.co/spaces/Malavnaik/dublin-bikes-dbt-docs) show every model.

## Decisions and trade-offs
{% include study/decisions.html %}

## How it is tested
{{ site.data.pipeline.tests_total }} automatic data tests run every time the tables are rebuilt:

- **Keys** are unique and never empty, and every fact links to its station and hour.
- **Counts** are never negative.
- **Placeholders** stay out. One "station" in the feed never has a bike, and left in, it tops every "most often empty" list.
- **Freshness:** the newest snapshot is under 2 hours old. If it fails, the run turns red.
- **Volume:** at least 75% of the expected snapshots arrived in the last 24 hours. If it fails, the run shows a warning.

## What the data says
**Rain cuts trips, but you can't see it by counting bikes.** I compared the {{ nov.wet_hours }} rainy hours of November 2026 with its {{ nov.dry_hours }} dry hours, matched by hour of day and by weekday or weekend:

| Measure | Dry hours | Rainy hours | Change |
|---|---|---|---|
| Estimated pickups (dry hours = 100) | 100 | {{ 100 | plus: nov.pct_change_vs_dry_same_hour }} | **{{ nov.pct_change_vs_dry_same_hour | abs }}% fewer** |
| Docks holding a bike | 37.1% | 37.2% | almost none |

The question I started with asked about bikes *free*, and that turned out to be the wrong measure. Most bikes are parked at any moment, so fewer trips barely move the total. Pickups are estimated from drops between snapshots, so they show what availability hides.

The [Dublin Bikes statistics](/dublin-bikes/) page updates every month with the busiest stations, peak hours and the rain effect.

### Live, saved or sample?

| What you see | Data | How fresh |
|---|---|---|
| Live dashboard, below | The whole history, from 16 October 2026 | Live: updated after each hourly run |
| Station map, below, and the map on the home page | The last 48 hours, as hourly averages | Live if under 2 hours old; otherwise the last saved snapshot, and it says so |
| Map on the Work page | One hour | Saved when this site was last published |
| SQL console, below and in Labs | {{ site.data.sql_sample.from_utc | date: "%-d" }} to {{ site.data.sql_sample.to_utc | date: "%-d %B %Y" }} | A fixed sample of past data |

### Live dashboard
<div id="dash" aria-live="polite"><p class="muted">Loading the latest data…</p></div>

<script>
(async function () {
  const box = document.getElementById('dash');
  const base = 'https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts/resolve/main/';
  try {
    const [d, log] = await Promise.all(['dashboard.json', 'run_log.json'].map(f => fetch(base + f).then(r => { if (!r.ok) throw r.status; return r.json(); })));
    const s = d.summary, esc = t => String(t).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
    const series = w => d.by_local_hour.filter(r => r.is_weekend === w).map(r => [r.local_hour, r.pct_time_empty]);
    const max = Math.max(5, ...d.by_local_hour.map(r => r.pct_time_empty));
    const pts = w => series(w).map(([h, v]) => `${60 + h * 23},${190 - v / max * 160}`).join(' ');
    const ticks = [0, 6, 12, 18, 23].map(h => `<text x="${60 + h * 23}" y="218" text-anchor="middle">${h}:00</text>`).join('');
    const rows = d.most_often_empty.map(r => `<tr><td>${esc(r.station_name)}</td><td>${r.pct_time_empty}%</td></tr>`).join('');
    const rain = Object.fromEntries(d.rain.map(r => [r.weather, r]));
    box.innerHTML = `
      <p><strong>Pipeline status:</strong> last run ${esc(log.run_at.slice(0, 16).replace('T', ' '))} UTC ·
        ${log.tests_passed} of ${log.tests_total} data checks passed ${log.ok ? '✅' : '⚠️'} ·
        ${s.stations} active stations · ${s.n_hours} hours of data (${esc(s.first_day)} to ${esc(s.last_day)})</p>
      <p><strong>How often are stations empty, by hour of day (Dublin time)?</strong></p>
      <svg viewBox="0 0 640 228" role="img" aria-label="Line chart: percentage of time stations are empty by hour, weekdays and weekends" style="width:100%;height:auto;max-width:640px" font-family="sans-serif" font-size="20">
        <g stroke="currentColor" opacity=".25"><line x1="60" y1="190" x2="600" y2="190"/><line x1="60" y1="30" x2="600" y2="30"/></g>
        <text x="54" y="34" text-anchor="end" fill="currentColor">${max.toFixed(0)}%</text><text x="54" y="194" text-anchor="end" fill="currentColor">0%</text>
        <g fill="currentColor">${ticks}</g>
        <polyline points="${pts(false)}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
        <polyline points="${pts(true)}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 4"/>
      </svg>
      <p class="muted">Solid line: weekdays. Dashed line: weekends. Average share of each hour that a station had no bikes.</p>
      ${rain.raining && rain.dry ? `<p><strong>Rain, all hours so far:</strong> on average ${rain.raining.pct_bikes_available}% of dock capacity held bikes in hours with rain (${rain.raining.n_hours} hours), against ${rain.dry.pct_bikes_available}% in dry hours (${rain.dry.n_hours} hours). A simple average, not matched by hour of day.</p>` : ''}
      <details><summary>Stations most often empty</summary>
      <table><thead><tr><th>Station</th><th>Share of time empty</th></tr></thead><tbody>${rows}</tbody></table></details>`;
  } catch (e) {
    box.innerHTML = '<p class="muted">The live data couldn\'t load right now. It is published at <a href="https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts">Hugging Face</a>.</p>';
  }
})();
</script>

## Station map
Every Dublinbikes station on a street map, at the newest hour of data. Bigger, more solid circles have more bikes free, and an amber ring means the station is empty. Tap or point at a station for its numbers; the full list is under the map.

<div class="island station-map" data-island="stationmap" data-island-file="sky" data-src="{{ '/assets/data/sky.json' | relative_url }}"{% if site.data.sky_live.url != "" %} data-live="{{ site.data.sky_live.url }}"{% endif %}>
  <button class="btn btn-accent" type="button" data-island-load>Load the map</button>
</div>
<p class="small muted">Map data and map images © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. The map images load from OpenStreetMap's servers only when you reach this map. Map library: <a href="https://leafletjs.com">Leaflet</a>.</p>

## Query the data
{% include sandbox-sql.html %}

## What broke, and what changed
A 25-minute outage at the source became five days of thin data, because of a safety switch I had built myself.

{% include study/incident.html %}

**The lesson:** in November I fixed the symptom, by adding retries. The real fault was a collector that could stop for good and wait for someone to notice. Now a failed run is only a failed run, and the alarm sits outside the system it watches.

## Limits and next steps
- **One season.** The data starts on 16 October 2026, so it can't say anything about spring or summer yet.
- **One weather station.** Rain is measured at Dublin Airport, not at each bike station.
- **Pickups are estimates.** They include bikes moved by the scheme's own vans.
- **One broken station could pass.** Freshness is checked for the whole feed. A check for each station is next.
- **Many small files.** The collector saves about 100 a day. They need merging into daily files before a year is out.

## Evidence
- [Code on GitHub](https://github.com/malavnaik99/dublin-data-pipeline), including the dbt models, the tests and both fixes
- [Raw snapshots](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-raw) and [modelled tables](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts) on Hugging Face
- [How I built it: A Tested Dublin Bikes Data Pipeline, for €0]({{ '/blog/dublin-bikes-data-pipeline/' | relative_url }})
