"""Refreshes the small sample behind the SQL console (Labs and the Dublin bikes page) from the pipeline's published tables.

    pip install duckdb pytz
    python3 scripts/sql_sample.py 2026-12-15     # the 14 full days ending on this day (Dublin time)

Writes assets/data/dublin-bikes/*.parquet and _data/sql_sample.json. Stops without changing anything if an hour is missing,
so pick a stretch without an outage. Afterwards check that the "What you should see" line for SQL in labs/index.md is still true.
"""
import datetime, json, pathlib, shutil, sys, tempfile, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/data/dublin-bikes"
SOURCE = "https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts/resolve/main/marts/"
TABLES = ("fct_station_hour", "dim_station", "dim_hour")
DAYS = 14


def main(last_day):
    import duckdb
    tmp = pathlib.Path(tempfile.mkdtemp())
    c = duckdb.connect()
    c.sql("set timezone = 'UTC'")
    for t in TABLES:
        urllib.request.urlretrieve(f"{SOURCE}{t}.parquet", tmp / f"{t}-full.parquet")
        c.sql(f"create view {t}_full as select * from '{tmp}/{t}-full.parquet'")
    first_day = last_day - datetime.timedelta(days=DAYS - 1)
    c.sql(f"create view dim_hour as select * from dim_hour_full where local_date between '{first_day}' and '{last_day}' order by hour_utc")
    c.sql("create view fct_station_hour as select f.* from fct_station_hour_full f semi join dim_hour using (hour_utc) order by station_id, hour_utc")
    c.sql("create view dim_station as select * from dim_station_full order by station_id")
    hours = c.sql("select count(distinct hour_utc) from fct_station_hour").fetchone()[0]
    assert hours in (DAYS * 24 - 1, DAYS * 24, DAYS * 24 + 1), f"only {hours} of {DAYS * 24} hours have data: choose other days"  # ±1: clock changes
    orphans = c.sql("select count(*) from fct_station_hour anti join dim_station using (station_id)").fetchone()[0]
    assert orphans == 0, f"{orphans} rows have no station"
    lo, hi = c.sql("select min(hour_utc), max(hour_utc) from fct_station_hour").fetchone()
    rows = {}
    for t in TABLES:
        c.sql(f"copy (from {t}) to '{tmp}/{t}.parquet' (format parquet, compression zstd)")
        rows[t] = c.sql(f"select count(*) from {t}").fetchone()[0]
    for t in TABLES:
        shutil.copy(tmp / f"{t}.parquet", OUT / f"{t}.parquet")
    info = {"source": "huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts (marts/*.parquet)", "days": DAYS,
            "from_utc": lo.strftime("%Y-%m-%dT%H:%M:%SZ"), "to_utc": hi.strftime("%Y-%m-%dT%H:%M:%SZ"), "rows": rows}
    (ROOT / "_data/sql_sample.json").write_text(json.dumps(info, indent=1) + "\n")
    print(info)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(datetime.date.fromisoformat(sys.argv[1]))
