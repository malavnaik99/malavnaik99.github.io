---
id: 18
title: "Building a Hybrid Data Warehouse Across SQL Server, PostgreSQL and MongoDB"
slug: hybrid-data-warehouse-sql-postgres-mongodb
description: "Lessons from an ETL project that pulled relational and document data into one analytics layer for near real-time dashboards."
series: data-engineering
tags: [dataengineering, mongodb, postgresql, etl]
image: "/images/malav-naik-hilltop-sea-view-shading-eyes.jpg"
image_alt: "Malav Naik in a cap shading his eyes on a heather hill above the sea"
week: 9
platforms: [blog, devto, medium, linkedin]
canonical_url: "https://malavnaik.com/blog/hybrid-data-warehouse-sql-postgres-mongodb/"
status: ready
---

![Malav Naik in a cap shading his eyes on a heather hill above the sea – Building a Hybrid Data Warehouse Across SQL Server, PostgreSQL and MongoDB](/images/malav-naik-hilltop-sea-view-shading-eyes.jpg){: width="960" height="1280"}

Real organisations rarely keep data in one database. During my MSc I built a hybrid data warehouse that pulled multi-source datasets with millions of records from SQL Server, PostgreSQL and MongoDB into one analytics layer, then built dashboards on top for non-technical users.

Here's what working across three very different databases taught me.

## The challenge: three data shapes

- **SQL Server and PostgreSQL** hold relational, typed tables with enforced schemas.
- **MongoDB** holds JSON-like documents: nested, flexible, and sometimes inconsistent between records.

The warehouse needs one consistent shape for analysis. Most of the work is translating between those worlds.

## Lesson 1: Flatten documents deliberately

A MongoDB document might contain an array of nested objects. You have to decide: one row per document, or one row per array element? That's the same "grain" decision as in any data model. Get it wrong and counts double. Write the decision down for every collection.

## Lesson 2: Expect schema drift

Documents don't enforce a schema, so a field can be missing, renamed or change type between records. The pipeline must handle that gracefully:

- Default missing fields explicitly rather than failing.
- Log unexpected fields instead of silently dropping them.
- Validate types on the way in.

## Lesson 3: Standardise types early

Dates are the classic problem. One source stores UTC timestamps, another local time strings, a third Unix epochs. Convert everything to one standard (UTC) in the first transformation step and never think about it again.

## Lesson 4: If the data must stay fresh, load incrementally

For a one-off analysis, reloading everything is fine. For a warehouse that has to stay up to date, reloading everything on each run doesn't scale. Use change tracking: timestamps, change data capture or MongoDB change streams, depending on the source. Load only what changed since the last successful run.

## Lesson 5: Keep a raw layer

Land source data unchanged before transforming it. When a transformation bug appears, you can reprocess from raw without hitting the source systems again. This "raw, cleaned, modelled" layering is common in modern lakehouse designs for good reason.

## Lesson 6: Design the dashboard for the decision

The final consumers were non-technical. The most useful dashboards answered a specific question at a glance, with drill-down for anyone who wanted detail. Technical sophistication underneath, simplicity on top.

Polyglot data is normal now. The skill isn't knowing every database; it's knowing how to make different shapes of data agree.
