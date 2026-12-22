# Where every number on the site comes from

**Project numbers live in [`_data/claims.yml`](../_data/claims.yml)** (since 22 Dec 2026): each with its meaning, period, method, source and check
date. Pages read their headline figures from there, and every deploy runs `scripts/claims_check.py`, which stops if a project page, the home page,
Labs, About or the résumé states a number that isn't in it. This page holds the rest. If a number can't be traced, it doesn't go on the site.

| Shown | Where it appears | Source |
|---|---|---|
| ~10 years in data | Hero paragraph, Ask answer | About page ("about 10 years of experience across India and Ireland"); résumé dates 2015 to today |
| Outage times | same section | Commits 470d960, d6774d2 and aa517a8 in [dublin-data-pipeline](https://github.com/malavnaik99/dublin-data-pipeline); issues 84, 98 and 101 in this repo |
| Live "last run N min ago" | Proof strip, photo-card readout, featured badge | Fetched in the browser from the GitHub Actions API: the latest successful run of `ingest.yml` in the public repo `malavnaik99/dublin-data-pipeline`. Shown as live only if that run finished within the last 60 minutes; otherwise the page says "runs every 15 min" |
| MSc Data Analytics, NCI | Journey | Résumé and About: MSc in Data Analytics, National College of Ireland, 2024–2025 |
| ~25% lower infrastructure cost | Ask answer, journey |
| Bike sky summary ("N bikes at N stations, N empty") and every light in the hero | Home page hero | `_data/sky.json`, made by `scripts/make_sky.py` from `assets/data/dublin-bikes/*.parquet`: the last 48 hours of `fct_station_hour.avg_bikes` (rounded) for every station in `dim_station`, without STATION118 and the 0-dock station. Labelled "saved snapshot"; labelled "live" only when the pipeline's file (`_data/sky_live.json`) is under 2 hours old |
| Station map numbers ("X of Y bikes", the summary and the station list) | Dublin bikes project page, Station map | The same data as the hero sky: `_data/sky.json` (saved snapshot, newest hour) or the pipeline's live file when it is under 2 hours old; labelled "saved snapshot" or "live" |
| Precision, recall, share flagged and wrongly-flagged rates at each threshold | Home hero demo (all groups plus black, white, gay or lesbian, muslim), moderation sandbox | `assets/data/moderation-sweep.json` (see Sandboxes below). The hero's four groups are the four with the highest wrongly-flagged rate at the 0.22 review threshold | Résumé and post 03: the Azure SQL migration at S&P Global Market Intelligence cut infrastructure costs by about 25% |

## Sandboxes

| Sandbox | Data file | Source |
|---|---|---|
| Moderation threshold | `assets/data/moderation-sweep.json` | [moderation-classifier `results/threshold-sweep.json`](https://github.com/malavnaik99/moderation-classifier/blob/main/results/threshold-sweep.json), made by the Kaggle notebook `moderation-threshold-sweep`: the published DistilBERT re-scores the same 180,488 test comments (no retraining). It reproduced ROC-AUC 0.9574, 79.7% recall at the 0.219 review threshold, and the published false-positive rates (e.g. 35.6% for "black", 9.6% overall) before saving. |
| DSA keyword vs vector | `assets/data/dsa-examples.json` | [eu-dsa-search `out/sandbox.json`](https://github.com/malavnaik99/eu-dsa-search/blob/main/out/sandbox.json), made by `eval/sandbox_examples.py` with the same documents, tokenizer and model as the published evaluation. It reproduced the published top-3 hits (keyword 17/25 = 68%, vector 21/25 = 84%) before saving. |
| SQL console | `assets/data/dublin-bikes/*.parquet`, dates in `_data/sql_sample.json` | `scripts/sql_sample.py`, from the published marts on [Hugging Face](https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts): every station, 14 full days (2–15 Dec 2026), 37,968 station-hours. Queries run in the visitor's browser with DuckDB-WASM 1.29.0 from jsDelivr. |

## Job titles (journey)

From Malav, 26 Oct 2026:

- Data Analyst, Bright Info Solutions, 2015–2019
- Data Analyst & ETL Developer, S&P Global Market Intelligence, 2019–2024
- MSc Data Analytics, National College of Ireland, 2024–2025
- Escalation Operations Analyst, Accenture, Dublin, 2026–now (platform integrity, for a global technology client)

## Toolkit

Approved by Malav on 26 Oct 2026. It lists only tools that appear on the résumé or on a project page. See `_data/toolkit.yml`.
