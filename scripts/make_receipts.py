"""Writes _data/receipts.json from _data/claims.yml: the cards behind "How it was measured" under the home page's three
measured results (where each number came from: dataset, file, test).

    python3 scripts/make_receipts.py             # write _data/receipts.json
    python3 scripts/make_receipts.py --check     # fail if it differs from claims.yml, and recount the 84% (run by the deploy)
    python3 scripts/make_receipts.py --self-test # test the reader
"""
import json, pathlib, sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / "_data/claims.yml", ROOT / "_data/receipts.json"
KEYS = {"rocauc": ("moderation-classifier", "rocauc"), "dsa": ("ask-the-dsa", "top3"),
        "tests": ("dublin-bikes-pipeline", "tests")}  # card name: (project, metric), in page order


def read(claims):
    """The three results as {key: {shown, dataset, file, test}}, from their entries in _data/claims.yml."""
    out = {}
    for key, (project, metric) in KEYS.items():
        m = claims["projects"][project]["metrics"][metric]
        out[key] = {"shown": m.get("value", "Number of data tests (from the pipeline's run log)"),
                    "dataset": m["data"], "file": m["source"], "test": m["method"]}
    return out


def recount():
    """Count the DSA search results again from the saved file: the 84% (and the 17 vs 21 shown on the site) must be what it says."""
    ex = json.loads((ROOT / "assets/data/dsa-examples.json").read_text())["examples"]
    hits = {m: sum(any(a["article"] in e["expected"] for a in e[m]) for e in ex) for m in ("keyword", "vector")}
    if (len(ex), hits) != (25, {"keyword": 17, "vector": 21}):
        sys.exit(f"The saved DSA results give {hits} of {len(ex)}, not the published 17 and 21 of 25 (_data/claims.yml).")


def self_test():
    m = {"value": "9%", "data": "d [a](u)", "source": "`f`", "method": "t"}
    r = read({"projects": {p: {"metrics": {k: m}} for p, k in KEYS.values()}})
    assert list(r) == list(KEYS) and r["dsa"] == {"shown": "9%", "dataset": "d [a](u)", "file": "`f`", "test": "t"}
    read(yaml.safe_load(SRC.read_text()))  # the real entries are complete
    print("Self-test passed.")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test(); sys.exit()
    new = json.dumps(read(yaml.safe_load(SRC.read_text())), indent=1, ensure_ascii=False) + "\n"
    recount()
    if "--check" in sys.argv:
        if not OUT.exists() or OUT.read_text() != new:
            sys.exit("The receipt cards (_data/receipts.json) don't match _data/claims.yml. Run: python3 scripts/make_receipts.py")
        print("Receipts match claims.yml.")
    else:
        OUT.write_text(new)
        print("wrote", OUT.relative_to(ROOT))
