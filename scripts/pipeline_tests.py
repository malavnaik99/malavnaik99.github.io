"""Writes _data/pipeline.json: how many automatic data tests the Dublin bikes pipeline runs, how many passed and how many
station-hours it holds, read from its public run log, so those numbers on the site match the pipeline without hand edits.

Runs in the deploy workflow before the Jekyll build. If the run log can't be read, it keeps the committed
_data/pipeline.json (the last known count) and only warns, so a Hugging Face outage never blocks a deploy.
The weekly site health check opens an issue if the run log stays unreadable or the live site shows another number.

    python3 scripts/pipeline_tests.py              # update _data/pipeline.json
    python3 scripts/pipeline_tests.py --self-test  # test the reader offline
"""
import json, pathlib, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "_data/pipeline.json"
RUN_LOG = "https://huggingface.co/datasets/Malavnaik/dublin-bikes-weather-marts/resolve/main/run_log.json"


def read(body):
    """The run log's test count, checked to be a sensible whole number; ValueError otherwise."""
    log = json.loads(body)
    n, run_at = log.get("tests_total"), log.get("run_at")
    if not isinstance(n, int) or isinstance(n, bool) or not 1 <= n <= 500:
        raise ValueError(f"tests_total should be a whole number from 1 to 500, got {n!r}")
    passed, hours = log.get("tests_passed"), (log.get("rows") or {}).get("fct_station_hour")
    if type(passed) is not int or not 0 <= passed <= n:
        raise ValueError(f"tests_passed should be a whole number from 0 to {n}, got {passed!r}")
    if type(hours) is not int or hours < 1:
        raise ValueError(f"rows.fct_station_hour should be a whole number above 0, got {hours!r}")
    return {"tests_total": n, "tests_passed": passed, "station_hours": hours, "run_at": run_at}


def fetch(url=RUN_LOG):
    req = urllib.request.Request(url, headers={"User-Agent": "malavnaik.com deploy (github.com/malavnaik99)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return read(r.read().decode("utf-8"))


def self_test():
    good = {"tests_total": 15, "tests_passed": 14, "rows": {"fct_station_hour": 169481}, "run_at": "2026-12-22T11:18:56+00:00"}
    assert read(json.dumps(good)) == {"tests_total": 15, "tests_passed": 14, "station_hours": 169481, "run_at": "2026-12-22T11:18:56+00:00"}
    for bad in (json.dumps({**good, "tests_passed": 16}), json.dumps({**good, "rows": {}}), '{"tests_total": 0}', '{"tests_total": "15"}', '{"tests_total": true}', '{}', 'not json'):
        try:
            read(bad)
            raise AssertionError(f"should reject {bad}")
        except ValueError:  # json.JSONDecodeError is a ValueError too
            pass
    kept = json.loads(OUT.read_text())
    assert kept["tests_total"] >= kept["tests_passed"] and kept["station_hours"] >= 1, "the committed _data/pipeline.json must be valid"
    print("Self-test passed.")


def main():
    try:
        data = fetch()
    except Exception as e:
        kept = json.loads(OUT.read_text())["tests_total"]
        print(f"::warning::Couldn't read the pipeline's run log ({type(e).__name__}: {e}). Keeping the last known numbers ({kept} tests).")
        return
    OUT.write_text(json.dumps(data, indent=1) + "\n")
    print(f"Pipeline runs {data['tests_total']} data tests (run log of {data['run_at']}).")


if __name__ == "__main__":
    self_test() if "--self-test" in sys.argv else main()
