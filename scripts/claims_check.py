"""Do the project numbers on the site all come from _data/claims.yml, and do they agree with each other?

    python3 scripts/claims_check.py              check everything (every deploy, before Jekyll)
    python3 scripts/claims_check.py --self-test  offline tests of the rules

Each problem names the project, the field, what is wrong and what to do. Real contradictions stop the deploy; things that are
only getting old or waiting for Malav are warnings, so an overdue check can never block the site's automatic updates.

It checks written figures: percentages, decimals, euro amounts, and numbers of three digits or more. Small whole numbers in
sentences ("three groups", "25 questions") and dated blog articles are not checked, except against the `never:` list.
"""
import datetime as dt
import json
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
LIVE = {k: ROOT / f"_data/{k}.json" for k in ("pipeline", "automation", "sql_sample")}
REQUIRED = ("unit", "kind", "definition", "period", "method", "source", "checked", "evidence")
INHERIT = ("period", "method", "source", "checked", "evidence")
# pages that aren't one project's own: their numbers may come from any project, or from `career`
SHARED = ("index.md", "labs/index.md", "about.md", "now.md", "resume/index.html", "_data/journey.yml", "identity/identity.json",
          "_includes/home/*.html", "_includes/sandbox-*.html", "_includes/automation-lab.html")
NEVER_IN = ("_projects/*.md", "_posts/*.md", "llms.txt", "backlinks/*.md", "_includes/**/*.html", *SHARED)
NUMBER = re.compile(r"(?<![\w/.,#&-])[€~]?(\d[\d,]*(?:\.\d+)?)(\s?(?:%|×|million|MB)|\+)?(?![\w/-]|\.\d)")


class NoRepeats(yaml.SafeLoader):
    """YAML quietly keeps the last of two entries with the same name; here that is an error."""


def no_repeats(loader, node, deep=False):
    keys = [loader.construct_object(k, deep) for k, _ in node.value]
    twice = {k for k in keys if keys.count(k) > 1}
    if twice:
        raise ValueError(f"'{sorted(twice)[0]}' is there twice (line {node.start_mark.line + 1} on). Keep one.")
    return yaml.SafeLoader.construct_mapping(loader, node, deep)


NoRepeats.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, no_repeats)


def figures(text):
    """The written figures in a text that need a source, e.g. {'84%', '180,488', '€0', '3.7'}."""
    out = set()
    for m in NUMBER.finditer(text):
        n, unit, whole = m.group(1).rstrip(","), (m.group(2) or "").strip(), m.group(0)
        plain = n.replace(",", "")
        year = "," not in n and not unit and "€" not in whole and re.fullmatch(r"(19|20)\d\d", n)
        if not year and (unit or "." in n or "€" in whole or len(plain) >= 3):
            out.add(("€" if "€" in whole else "") + n + (" " if unit in ("million", "MB") else "") + unit.replace("×", ""))
    return out


def page_text(raw):
    """What a page says, without code, pictures, links, comments and sizes."""
    raw = re.sub(r"\{%-?\s*comment.*?endcomment\s*-?%\}|<script.*?</script>|<svg.*?</svg>|<style.*?</style>|```.*?```", " ", raw, flags=re.S)
    raw = re.sub(r"\{%.*?%\}|\{\{.*?\}\}|<[^>]+>|https?://\S+|\]\([^)]*\)", " ", raw, flags=re.S)
    raw = re.sub(r"(?m)^(image|icon|order|screenshots|dataset|launched|lighthouse):.*$|^\s*- \{ src:.*$|(^|\s)# .*$", " ", raw)
    return re.sub(r"CC BY(-SA)? 4\.0|\b\d{1,2}:\d\d\b|\bv?\d+\.\d+\.\d+\b", " ", raw)


def front_matter(path):
    return yaml.safe_load(path.read_text(encoding="utf-8").split("---", 2)[1]) or {}


def live_value(path):
    """`from: pipeline.tests_total` → the number in _data/pipeline.json; None if it isn't there."""
    name, *keys = path.split(".")
    v = json.loads(LIVE[name].read_text(encoding="utf-8")) if name in LIVE else None
    for k in keys:
        v = v.get(k) if isinstance(v, dict) else None
    return v


def full(project, metric):
    """A metric with everything it takes from its project."""
    return {**{k: project.get(k) for k in INHERIT}, **metric}


def record_problems(C, today, slugs):
    """Problems inside claims.yml itself, as (project, field, problem, what to do)."""
    out, warn = [], []
    add = lambda *a: out.append(a)  # noqa: E731
    for pid, p in [*C["projects"].items(), ("career", {"name": "career", "evidence": "owner", "period": "career", "method": "stated by Malav",
                                                         "metrics": C.get("career", {})})]:
        if pid != "career" and pid not in slugs:
            add(pid, "id", "there is no page for it", f"the id must be a file name in _projects/: {', '.join(sorted(slugs))}")
        if not p.get("name"):
            add(pid, "name", "is missing", "add the project's name")
        for key, m in (p.get("metrics") or {}).items():
            f, where = full(p, m), f"metrics.{key}"
            for k in REQUIRED:
                if not f.get(k):
                    add(pid, f"{where}.{k}", "is missing", "every number needs it: add it here, or on the project for all its numbers")
            if f.get("kind") and f["kind"] not in C["kinds"]:
                add(pid, f"{where}.kind", f"'{f['kind']}' isn't a kind", f"use one of: {', '.join(C['kinds'])}")
            if f.get("evidence") and f["evidence"] not in C["evidence"]:
                add(pid, f"{where}.evidence", f"'{f['evidence']}' isn't a kind of evidence", f"use one of: {', '.join(C['evidence'])}")
            if bool(m.get("value")) == bool(m.get("from")):
                add(pid, f"{where}.value", "needs either value or from, not both or neither", 'value: "84%", or from: pipeline.tests_total')
            elif m.get("from") and not isinstance(live_value(m["from"]), int):
                add(pid, f"{where}.from", f"'{m['from']}' gives no number", "check the name in the data file")
            for path in re.findall(r"`((?:_data|assets|scripts|data|docs|india-eu-trade)/[^`]+)`", " ".join(str(f.get(k)) for k in ("source", "method", "data"))):
                if not (ROOT / path).exists():
                    add(pid, f"{where}.source", f"the file {path} doesn't exist", "point it at the file that holds the evidence")
            for slug in re.findall(r"\]\(/projects/([^/)]+)/\)", str(f)):
                if slug not in slugs:
                    add(pid, f"{where}.source", f"links to /projects/{slug}/, which doesn't exist", "correct the link")
            if pid != "career" and f.get("source") and not re.search(r"\]\((https://|/)|`[^`]+`", f["source"]):
                add(pid, f"{where}.source", "gives no link or file", "link the page, repository or file where the number can be seen")
            c = f.get("checked")
            if c and (not isinstance(c, dt.date) or c > today):
                add(pid, f"{where}.checked", f"'{c}' isn't a past date", "write the day it was last checked, like 2026-12-22")
            elif c and (today - c).days > 365:
                warn.append(f"{pid} · {where}: last checked {c}, over a year ago")
            days = [dt.datetime.strptime(x, "%d %B %Y") for x in re.findall(r"\b\d{1,2} (?:January|February|March|April|May|June|July|August|"
                    r"September|October|November|December) \d{4}", str(f.get("period")))]
            if days != sorted(days):
                add(pid, f"{where}.period", "ends before it starts", "put the earlier date first")
            if m.get("needs_owner"):
                warn.append(f"{pid} · {where}: only Malav can confirm this ({m.get('value')} {m.get('unit')})")
        size, n = p.get("sizes"), lambda k: (p["metrics"].get(k) or {}).get("n")  # noqa: E731
        if size:
            total, parts = n(size["total"]), [n(k) for k in size["parts"]]
            if not total or None in parts:
                add(pid, "sizes", "names a size with no plain number", "give each one an `n:`")
            elif abs(sum(parts) - total) > total * 0.01:
                add(pid, "sizes", f"training, validation and test add up to {sum(parts):,}, but the dataset is {total:,}", "correct the size that is wrong")
            for small, big in size.get("within", {}).items():
                if not n(small) or not n(big) or n(small) > n(big):
                    add(pid, f"sizes.{small}", f"is larger than '{big}', which it is taken from", "a part can't be larger than the whole")
    return out, warn


def recounts():
    """Count again from the saved results, where this repo has them: (project, metric, value it must be)."""
    sweep = json.loads((ROOT / "assets/data/moderation-sweep.json").read_text())["check"]
    dsa = json.loads((ROOT / "assets/data/dsa-examples.json").read_text())["examples"]
    hits = {m: sum(any(a["article"] in e["expected"] for a in e[m]) for e in dsa) for m in ("keyword", "vector")}
    groups = json.loads((ROOT / "_data/moderation_groups.json").read_text())
    trade = json.loads((ROOT / "_data/india_eu_trade/sources.json").read_text())
    sectors = len(json.loads((ROOT / "_data/india_eu_trade/sectors.json").read_text())["sectors"])
    return [("moderation-classifier", "rocauc", f"{sweep['roc_auc']:.3f}"), ("moderation-classifier", "test", f"{sweep['test_rows']:,}"),
            ("moderation-classifier", "false_flags", f"{groups['all']['model']}%"),
            ("moderation-classifier", "worst_group", f"{max(g['model'] for g in groups['groups']) / groups['all']['model']:.1f}×"),
            ("ask-the-dsa", "top3", f"{hits['vector'] / len(dsa):.0%}"), ("ask-the-dsa", "questions", str(len(dsa))),
            ("india-eu-trade", "sources", str(len(trade["sources"]))),
            ("india-eu-trade", "choices", str(sum((len(r["needs"]) + 1) * (sectors + 1) for r in trade["roles"])))]


def page_problems(C, files):
    """Numbers on the pages that claims.yml doesn't have. files: {path: raw text}."""
    out = []
    known = {pid: figures(json.dumps(p, ensure_ascii=False, default=str)) for pid, p in C["projects"].items()}
    everything = set().union(*known.values(), figures(json.dumps(C.get("career", {}), ensure_ascii=False, default=str)))
    for path, raw in files.items():
        slug = re.fullmatch(r"_projects/(.+)\.md", path)
        pid = slug.group(1) if slug else "any project"
        for n in sorted(figures(page_text(raw)) - (known.get(pid, set()) if slug else everything)):
            out.append((pid, path, f"says {n}, which isn't in _data/claims.yml", "correct the page, or add the number there with its source"))
    return out


def display_problems(C, projects):
    """Headline figures (`stats`, `results`) must name a claim, never hold a typed number."""
    out = []
    for slug, fm in projects.items():
        if slug not in C["projects"]:
            out.append((slug, "_data/claims.yml", "has no record", "add the project there, even with `metrics: {}`"))
            continue
        for field in ("stats", "results"):
            for i, s in enumerate(fm.get(field) or [], 1):
                for k in [s.get("claim")] + ([s["of"]] if s.get("of") else []):
                    if k not in C["projects"][slug]["metrics"]:
                        out.append((slug, f"{field}, item {i}", f"has no known claim ({k or s.get('value')!r})",
                                    f"write claim: and one of {', '.join(C['projects'][slug]['metrics']) or '(none yet)'}"))
        for f in fm.get("facts") or []:
            if f.get("record") and not C["projects"][slug].get(f["record"]):
                out.append((slug, f"facts, {f['k']}", f"'{f['record']}' isn't on its record", "add it to the project in _data/claims.yml"))
    return out


def reference_problems(slugs):
    out = []
    links = {("_data/writing.yml", v["project"]) for v in yaml.safe_load((ROOT / "_data/writing.yml").read_text())["projects"].values()}
    links |= {("about.md", b[k]) for b in front_matter(ROOT / "about.md")["build"] for k in ("project", "also") if b.get(k)}
    for pattern in NEVER_IN:
        for f in ROOT.glob(pattern):
            links |= {(str(f.relative_to(ROOT)), m) for m in re.findall(r"/projects/([a-z0-9-]+)/", f.read_text(encoding="utf-8"))}
    for where, slug in sorted(links):
        if slug not in slugs:
            out.append((slug, where, "links to a project that doesn't exist", f"use one of: {', '.join(sorted(slugs))}"))
    return out


def wording_problems(C, files):
    return [("any project", path, f'says "{m.group(0)}"', rule["say"]) for path, raw in files.items() for rule in C["never"]
            for m in [re.search(rule["match"], re.sub(r"\s+", " ", raw), re.I)] if m]


def self_test():
    assert figures("84% of 25, 180,488 comments, €0, 1.8 million, 3.7 times, 15+ cases, in 2026") == {"84%", "180,488", "€0", "1.8 million", "3.7", "15+"}
    assert figures("2,000 stations, 0.957. GPT-3.5 and RSA-2048, Article 74, 617-digit") == {"2,000", "0.957"}
    assert figures(page_text('<td width="480">{% include x n=300 %} [a](/x/500) https://a.ie/700 text 900 # note 800')) == {"900"}
    day = dt.date(2026, 12, 22)
    m = {"value": "84%", "unit": "u", "kind": "result", "definition": "d", "source": "`x`"}
    C = {"kinds": {"result": ""}, "evidence": {"rerun": ""}, "never": [{"match": "daily dbt", "say": "hourly"}], "career": {},
         "projects": {"a": {"name": "A", "evidence": "rerun", "period": "2 May 2026 to 3 May 2026", "method": "m", "checked": day, "metrics": {"x": m}}}}
    P = C["projects"]["a"]
    probs = lambda **kw: [x[1] for x in record_problems({**C, "projects": {"a": {**P, **kw}}}, day, {"a"})[0]]  # noqa: E731
    assert probs() == []
    assert probs(metrics={"x": {**m, "definition": ""}}) == ["metrics.x.definition"] and probs(method=None) == ["metrics.x.method"]
    assert probs(metrics={"x": {**m, "source": "trust me"}}) == ["metrics.x.source"]
    assert probs(metrics={"x": {**m, "source": "`_data/nothing.json`"}}) == ["metrics.x.source"]
    assert probs(period="3 May 2026 to 2 May 2026") == ["metrics.x.period"] and probs(checked=dt.date(2027, 1, 1)) == ["metrics.x.checked"]
    assert record_problems(C, day + dt.timedelta(days=400), {"a"})[0] == [] and record_problems(C, day + dt.timedelta(days=400), {"a"})[1]  # old: a warning
    z = lambda t, a, b, c: probs(sizes={"total": "t", "parts": ["a", "b", "c"], "within": {"c": "a"}},  # noqa: E731
                                 metrics={k: {**m, "n": v} for k, v in zip("tabc", (t, a, b, c))})
    assert z(100, 80, 10, 10) == [] and z(100, 80, 30, 10) == ["sizes"] and "sizes.c" in z(100, 10, 10, 80)
    assert record_problems(C, day, {"b"})[0][0][:2] == ("a", "id")
    assert page_problems(C, {"_projects/a.md": "It scored 84%, then 91%."})[0][:3] == ("a", "_projects/a.md", "says 91%, which isn't in _data/claims.yml")
    assert display_problems(C, {"a": {"stats": [{"claim": "x"}]}}) == [] and display_problems(C, {"a": {"stats": [{"value": "9%"}]}})
    assert display_problems(C, {"new": {}})[0][2] == "has no record"
    assert wording_problems(C, {"p": "a daily\ndbt run"})
    try:
        yaml.load("a: {x: 1}\nb: 2\na: 3", NoRepeats)
        raise SystemExit("a repeated id must fail")
    except ValueError as e:
        assert "'a' is there twice" in str(e)
    print("Self-test passed.")


def main():
    try:
        C = yaml.load((ROOT / "_data/claims.yml").read_text(encoding="utf-8"), NoRepeats)
    except (ValueError, yaml.YAMLError) as e:
        sys.exit(f"::error file=_data/claims.yml::_data/claims.yml can't be read: {e}")
    projects = {p.stem: front_matter(p) for p in sorted((ROOT / "_projects").glob("*.md"))}
    read = lambda patterns: {str(f.relative_to(ROOT)): f.read_text(encoding="utf-8") for g in patterns for f in sorted(ROOT.glob(g))}  # noqa: E731
    probs, warnings = record_problems(C, dt.date.today(), set(projects))
    if not probs:
        for pid, key, must in recounts():
            if C["projects"][pid]["metrics"][key]["value"] != must:
                probs.append((pid, f"metrics.{key}.value", f"says {C['projects'][pid]['metrics'][key]['value']}, but the saved results give {must}",
                              "correct the value, or find out why the results changed"))
    probs += display_problems(C, projects) + reference_problems(set(projects))
    probs += page_problems(C, read(("_projects/*.md", *SHARED))) + wording_problems(C, read(NEVER_IN))
    for w in warnings:
        print(f"::warning file=_data/claims.yml::{w}")
    for project, field, problem, fix in probs:
        print(f"::error::Project: {project} | Where: {field} | Problem: {problem} | Fix: {fix}")
    n = sum(len(p["metrics"]) for p in C["projects"].values())
    print(f"Project numbers: {len(projects)} projects, {n} numbers, {len(probs)} problems, {len(warnings)} reminders.")
    return 1 if probs else 0


if __name__ == "__main__":
    sys.exit(self_test() if "--self-test" in sys.argv else main())
