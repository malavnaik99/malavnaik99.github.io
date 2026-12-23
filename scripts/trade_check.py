"""Checks the India–EU trade guide's data (_data/india_eu_trade/*.json), so a typo can't break /india-eu-trade/.

  python3 scripts/trade_check.py              check every record has what the page needs (runs in every deploy)
  python3 scripts/trade_check.py --links      also open every link in the data and report dead ones (monthly)
  python3 scripts/trade_check.py --issue      as --links, then open, update or close the GitHub issue (monthly workflow)
  python3 scripts/trade_check.py --self-test  prove the checks catch broken records

Problems that stop the deploy: a missing or malformed field. Records not re-checked for 90 days, dead links and official
pages whose text has changed ("watch" in status.json) don't stop the deploy; the monthly run reports them in one issue,
"India–EU trade guide: needs checking". Fixes: india-eu-trade/README.md.
"""
import datetime, gzip, hashlib, html, json, os, pathlib, re, sys, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "_data/india_eu_trade"
STALE_DAYS = 90
ISSUE_TITLE = "India–EU trade guide: needs checking"
UA = {"User-Agent": "Mozilla/5.0 (compatible; malavnaik.com link check; +https://malavnaik.com/india-eu-trade/)"}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
WHEN = re.compile(r"^(day one|year \d+)( to year \d+)?$")  # full_from: "day one", "year 8", "day one to year 11"
ROLES = {"in-exporter", "in-importer", "eu-buyer", "eu-exporter"}
NEEDS = {"buyer", "supplier", "agent", "distributor", "fair", "market"}
COSTS = {"free", "browse", "membership", "paid", "check"}


def load():
    return {n: json.loads((DATA / f"{n}.json").read_text(encoding="utf-8")) for n in ("status", "sectors", "sources", "faq")}


def https(v):
    return isinstance(v, str) and v.startswith("https://")


def check(d, today=None):
    """Return (errors, stale): errors stop the deploy, stale records only go in the monthly issue."""
    today = today or datetime.date.today()
    errors, stale = [], []

    def dated(where, rec):
        v = rec.get("verified_on", "")
        if not DATE.match(str(v)):
            errors.append(f"{where}: verified_on must be a date like 2026-12-17 (found {v!r})")
            return
        age = (today - datetime.date.fromisoformat(v)).days
        if age > STALE_DAYS:
            stale.append(f"{where}: last verified {v} ({age} days ago)")
        if age < 0:
            errors.append(f"{where}: verified_on {v} is in the future")

    for m in d["status"].get("milestones", []):
        w = f"status.json › {m.get('id') or m.get('name') or '?'}"
        if not m.get("name"):
            errors.append(f"{w}: missing name")
        if m.get("state") not in ("done", "pending"):
            errors.append(f"{w}: state must be \"done\" or \"pending\"")
        if m.get("date") and not DATE.match(m["date"]):
            errors.append(f"{w}: date must look like 2026-12-16")
        if m.get("state") == "done" and DATE.match(str(m.get("date", ""))) and datetime.date.fromisoformat(m["date"]) > today:
            errors.append(f"{w}: a done step can't have a future date. Targets go in \"expected\", with state \"pending\"")
        if m.get("state") == "done" and not m.get("date"):
            errors.append(f"{w}: a done step needs its date")
        if m.get("state") == "pending" and not m.get("expected"):
            errors.append(f"{w}: a pending step needs \"expected\" (e.g. \"date not set yet\")")
        if not https(m.get("source_url")):
            errors.append(f"{w}: source_url must be an https:// link")
        dated(w, m)
    for x in d["status"].get("summary", []):
        if not (x.get("text") and https(x.get("source_url"))):
            errors.append("status.json › summary: every line needs text and an https:// source_url")
    for x in d["status"].get("figures", []):
        where = f"status.json › figures › {x.get('value', '?')}"
        if not (x.get("value") and x.get("label") and x.get("kind") and x.get("source_name") and https(x.get("source_url"))):
            errors.append(f"{where}: every figure needs value, label, kind, source_name and an https:// source_url")
        dated(where, x)
    if not any(m.get("bar") for m in d["status"].get("milestones", [])):
        errors.append("status.json: no step has \"bar\": true, so the status bar would be empty")
    for w in d["status"].get("watch", []):
        where = f"status.json › watch › {w.get('name', '?')}"
        if not (https(w.get("api")) and https(w.get("page")) and re.fullmatch(r"[0-9a-f]{16}", str(w.get("fingerprint", "")))):
            errors.append(f"{where}: needs an https:// api and page, and a 16-character fingerprint")
        dated(where, w)

    df = d["status"].get("differs", {})
    for x in df.get("rows", []):
        if not (x.get("what") and x.get("why") and all(x.get(k, {}).get("who") and x[k].get("says") and https(x[k].get("source_url")) for k in "ab")):
            errors.append(f"status.json › differs › {x.get('what', '?')}: needs what, why, and who, says and an https:// source_url for both a and b")
    if df:
        dated("status.json › differs", df)

    sector_ids = {s["id"] for s in d["sectors"].get("sectors", [])}
    for i, c in enumerate(d["sectors"].get("cards", []), 1):
        w = f"sectors.json › card {i} ({c.get('title', '?')})"
        if c.get("sector") not in sector_ids | {"all"}:
            errors.append(f"{w}: sector {c.get('sector')!r} isn't in the sectors list")
        if c.get("direction") not in ("in-eu", "eu-in"):
            errors.append(f"{w}: direction must be \"in-eu\" or \"eu-in\"")
        if c.get("status") not in ("pending", "confirmed"):
            errors.append(f"{w}: status must be \"pending\" or \"confirmed\"")
        for k in ("title", "summary"):
            if not c.get(k):
                errors.append(f"{w}: missing {k}")
        if not https(c.get("source_url")):
            errors.append(f"{w}: source_url must be an https:// link")
        for r in c.get("rates", []):
            if not (r.get("label") and r.get("duty_today") and r.get("duty_after")):
                errors.append(f"{w}: each rate needs label, duty_today and duty_after")
            # A final rate must never show without when it's reached, its first-year rate or its limits.
            rw, full = f"{w} › {r.get('label')}", str(r.get("full_from", ""))
            if not WHEN.match(full) or not r.get("phasing"):
                errors.append(f"{rw}: needs phasing (words) and full_from: \"day one\", \"year 8\" or \"day one to year 11\" (found {full!r})")
            elif full != "day one" and not full.startswith("day one") and not (r.get("year1") and isinstance(r.get("year1_pct"), (int, float))):
                errors.append(f"{rw}: the final duty comes later than day one, so year1 (words) and year1_pct (number) are needed")
            if isinstance(r.get("year1_pct"), (int, float)) and not (r.get("after_pct") or 0) <= r["year1_pct"] <= (r.get("today_pct") or 0):
                errors.append(f"{rw}: year1_pct must be between after_pct and today_pct")
            if "quota" in str(r.get("duty_after")) and not r.get("limit"):
                errors.append(f"{rw}: duty_after mentions a quota, so \"limit\" must say how big it is")
            tp, ap = r.get("today_pct"), r.get("after_pct")
            if (tp is None) != (ap is None):
                errors.append(f"{w} › {r.get('label')}: fill in both today_pct and after_pct, or neither")
            elif tp is not None and not (isinstance(tp, (int, float)) and isinstance(ap, (int, float)) and 0 <= ap <= tp):
                errors.append(f"{w} › {r.get('label')}: after_pct must be a number between 0 and today_pct")
        dated(w, c)
    for i, x in enumerate(d["sectors"].get("excluded", []), 1):
        w = f"sectors.json › excluded {i}"
        if x.get("direction") not in ("in-eu", "eu-in"):
            errors.append(f"{w}: direction must be \"in-eu\" or \"eu-in\"")
        if not (x.get("text") and https(x.get("source_url"))):
            errors.append(f"{w}: needs text and an https:// source_url")
        dated(w, x)

    for k in ("claim", "beyond"):
        for x in d["sectors"].get(k, []):
            w = f"sectors.json › {k} › {x.get('direction')}"
            if x.get("direction") not in ("in-eu", "eu-in") or not all(s.get("text") and https(s.get("source_url")) for s in x.get("steps", x.get("items", [{}]))):
                errors.append(f"{w}: needs a direction, and every line needs text and an https:// source_url")
            dated(w, x)
    look = d["sectors"].get("lookup", {})
    if not all(https(look.get(k, {}).get("url")) and look[k].get("name") for k in ("today", "years", "treaty")):
        errors.append("sectors.json › lookup: today, years and treaty each need a name and an https:// url")
    dated("sectors.json › lookup", look)
    dated("sectors.json › gsp", d["sectors"].get("gsp", {}))

    src = d["sources"]
    ids = [s.get("id") for s in src.get("sources", [])]
    for dup in {i for i in ids if ids.count(i) > 1}:
        errors.append(f"sources.json: id {dup!r} is used twice")
    for s in src.get("sources", []):
        w = f"sources.json › {s.get('id', '?')}"
        for k in ("name", "what"):
            if not s.get(k):
                errors.append(f"{w}: missing {k}")
        for k in ("url", "source_url"):
            if not https(s.get(k)):
                errors.append(f"{w}: {k} must be an https:// link")
        if not s.get("roles") or set(s["roles"]) - ROLES:
            errors.append(f"{w}: roles must be from {sorted(ROLES)}")
        if not s.get("needs") or set(s["needs"]) - NEEDS:
            errors.append(f"{w}: needs must be from {sorted(NEEDS)}")
        if not s.get("sectors") or set(s["sectors"]) - sector_ids - {"all"}:
            errors.append(f"{w}: sectors must be \"all\" or ids from sectors.json")
        if s.get("cost") not in COSTS:
            errors.append(f"{w}: cost must be one of {sorted(COSTS)}")
        if s.get("group") not in {g["id"] for g in src.get("groups", [])}:
            errors.append(f"{w}: group must be one of the ids in sources.json \"groups\"")
        if not 1 <= len(s.get("steps", [])) <= 4:
            errors.append(f"{w}: give 1 to 4 \"how to use it\" steps")
        if s.get("starts") or s.get("ends"):
            if not (DATE.match(str(s.get("starts"))) and DATE.match(str(s.get("ends"))) and s["starts"] <= s["ends"]):
                errors.append(f"{w}: starts and ends must both be dates like 2027-01-12, in that order")
            elif datetime.date.fromisoformat(s["ends"]) < today:
                stale.append(f"{w}: this fair ended on {s['ends']} (its date no longer shows). Put in the next edition's starts and ends from its own site")
        dated(w, s)
    for r in src.get("roles", []):
        if r.get("id") not in ROLES:
            errors.append(f"sources.json › roles: unknown role {r.get('id')!r}")
        for b in r.get("benefits", []):
            if not https(b.get("source_url")):
                errors.append(f"sources.json › roles › {r.get('id')}: every benefit needs an https:// source_url")
        for x in r.get("get_ready", []):
            if not (x.get("text") and https(x.get("source_url"))):
                errors.append(f"sources.json › roles › {r.get('id')}: every get_ready step needs text and an https:// source_url")
    for f in d["faq"]:
        if not (f.get("q") and f.get("a")):
            errors.append("faq.json: every question needs q and a")
        if not isinstance(f.get("roles", []), list) or set(f.get("roles", [])) - ROLES:
            errors.append(f"faq.json › {f.get('q', '?')}: roles must be a list of ids from {sorted(ROLES)} (the role pages that show it)")
    return errors, stale


def urls(d):
    """Every https:// link in the data: record links, and links inside texts. The "watch" pages are read separately."""
    found = set()

    def walk(x, key=""):
        if isinstance(x, dict):
            for k, v in x.items():
                if k != "watch":
                    walk(v, k)
        elif isinstance(x, list):
            for v in x:
                walk(v, key)
        elif isinstance(x, str) and key != "_help":
            found.update([x] if x.startswith("https://") else re.findall(r"\((https://[^)\s]+)\)", x))
    walk(d)
    return sorted(found)


def dead_links(d):
    """Links that are gone. Sites that refuse robots (401/403/429/202 challenge) or are briefly down (5xx) aren't counted."""
    dead = []
    for u in urls(d):
        try:
            urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40)
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                dead.append(f"{u} answers {e.code} (page gone)")
        except Exception as e:  # no such site, certificate expired, connection refused
            dead.append(f"{u} can't be opened: {getattr(e, 'reason', e)}")
    return dead


def fingerprint(text):
    """A short fingerprint of a page's words (tags and spacing ignored), to notice when an official page changes."""
    words = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text))).strip()
    return hashlib.sha256(words.encode("utf-8")).hexdigest()[:16]


def press_text(api):
    """The text of a European Commission press corner document (its public JSON, the same text as the web page)."""
    with urllib.request.urlopen(urllib.request.Request(api, headers=UA), timeout=40) as r:
        return json.loads(r.read())["docuLanguageResource"]["htmlContent"]


def watched(d, read=press_text):
    """Official pages in status.json "watch" whose text has changed since they were last read (e.g. after a vote)."""
    changed = []
    for w in d["status"].get("watch", []):
        try:
            fp = fingerprint(read(w["api"]))
        except Exception as e:
            changed.append(f"{w['name']} couldn't be read ({getattr(e, 'reason', e)}). Open {w['page']} yourself and check the status is still right.")
            continue
        if fp != w["fingerprint"]:
            changed.append(f"{w['name']} has changed since {w['verified_on']}: {w['page']} — read it for news (for example the European Parliament's vote or a new date), update `status.json` if anything moved, then set this entry's `fingerprint` to `{fp}` and `verified_on` to today's date.")
    return changed


def gh(method, path, payload=None):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}{path}", method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json", **UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or "null")


def report(errors, stale, dead, changed=()):
    run = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
    part = lambda title, how, rows: f"### {title}\n{how}\n\n" + "\n".join(f"- [ ] {r}" for r in rows) + "\n\n" if rows else ""
    return ("The monthly check of the India–EU trade guide (malavnaik.com/india-eu-trade/) found something to fix.\n\n"
            + part("Broken data (the site won't deploy until this is fixed)", "Open the file named on each line in `_data/india_eu_trade/` and fill in or correct that field.", errors)
            + part("An official page has changed", "The deal's status may have moved on. Read the page; if the status changed, update `_data/india_eu_trade/status.json` (steps in the README).", list(changed))
            + part("Dead links", "Open the link yourself. If the page moved, put the new address in the JSON file; if the source is gone, remove that record.", dead)
            + part("Not re-checked for 90 days", "Open its source_url, check the facts still match, then set `verified_on` to today's date. The page shows an amber \"may be out of date\" note on these until you do.", stale)
            + f"How to fix each kind of problem: `india-eu-trade/README.md`. This issue updates itself each month and closes itself once everything passes.\nRun log: {run}")


def file_issue(body):
    issues = [i for i in gh("GET", "/issues?state=open&per_page=100") if i["title"] == ISSUE_TITLE and "pull_request" not in i]
    if body and issues:
        gh("PATCH", f"/issues/{issues[0]['number']}", {"body": body})
    elif body:
        gh("POST", "/issues", {"title": ISSUE_TITLE, "body": body})
    for i in issues if not body else []:
        gh("POST", f"/issues/{i['number']}/comments", {"body": "The monthly check passed: everything is fixed. Closing."})
        gh("PATCH", f"/issues/{i['number']}", {"state": "closed"})


def self_test():
    good = load()
    e, _ = check(good)
    assert not e, f"the real data should pass: {e}"
    bad = json.loads(json.dumps(good))
    bad["status"]["milestones"][0]["state"] = "maybe"
    bad["sectors"]["cards"][1]["rates"][0]["after_pct"] = 50
    s = bad["sources"]["sources"][0]
    s["url"], s["cost"], s["verified_on"], s["group"] = "http://insecure.example", "cheap", "2020-01-01", "misc"
    bad["sources"]["sources"].append(dict(good["sources"]["sources"][1]))
    e, stale = check(bad, today=datetime.date(2026, 12, 23))
    text = "\n".join(e)
    for want in ("state must be", "after_pct must be", "url must be an https", "cost must be", "group must be", "used twice"):
        assert want in text, f"self-test: the check missed '{want}'"
    t = json.loads(json.dumps(good))
    wine = next(r for c in t["sectors"]["cards"] for r in c["rates"] if r["label"].startswith("Wine"))
    car = next(r for c in t["sectors"]["cards"] for r in c["rates"] if "quota" in r["duty_after"])
    fair = next(x for x in t["sources"]["sources"] if x.get("ends"))
    del wine["year1"], car["limit"]
    fair["starts"], fair["ends"] = "2026-01-10", "2026-01-12"
    t["status"]["milestones"][0]["date"] = "2099-01-01"
    e2, stale2 = check(t)
    for want in ("later than day one", "mentions a quota", "future date"):
        assert any(want in x for x in e2), f"self-test: the check missed '{want}'"
    assert any("this fair ended" in x for x in stale2), "self-test: a past trade fair was missed"
    assert any("2020-01-01" in x for x in stale), "self-test: the 90-day check missed an old record"
    assert any("een.ec.europa.eu" in u for u in urls(good)), "self-test: link list is missing sources"
    assert "Broken data" in report(e, stale, []), "self-test: issue text is missing a section"
    w = {"status": {"watch": [{"name": "Q&A", "api": "https://x", "page": "https://x", "fingerprint": fingerprint("<p>Old  text</p>"), "verified_on": "2026-12-18"}]}}
    assert watched(w, read=lambda u: "Old text") == [], "self-test: an unchanged page (only spacing and tags differ) was reported"
    assert "has changed" in watched(w, read=lambda u: "<p>New text</p>")[0], "self-test: a changed official page was missed"
    assert "couldn't be read" in watched(w, read=lambda u: 1 / 0)[0], "self-test: an unreadable official page was missed"
    assert "official page has changed" in report([], [], [], ["x"]), "self-test: issue text is missing the changed-page section"
    # The issue flow, against a pretend GitHub: opens one issue, then updates it, then closes it when all passes.
    global gh
    real, calls, open_issues = gh, [], []
    def fake(method, path, payload=None):
        calls.append((method, path))
        if method == "GET":
            return list(open_issues)
        if method == "POST" and path == "/issues":
            open_issues.append({"number": 7, "title": payload["title"]})
    gh = fake
    try:
        file_issue("problems")
        assert calls[-1] == ("POST", "/issues"), "self-test: a problem should open an issue"
        file_issue("problems")
        assert calls[-1] == ("PATCH", "/issues/7"), "self-test: a second run should update the same issue"
        file_issue("")
        assert calls[-1] == ("PATCH", "/issues/7") and calls[-2] == ("POST", "/issues/7/comments"), "self-test: passing should close it"
    finally:
        gh = real
    print("Self-test passed: broken fields, bad bars, final duties without their timing or limits, targets written as dates, past trade fairs, insecure links, unknown costs, duplicates, old records and changed official pages are all caught, and the issue opens, updates and closes.")


def main():
    if "--self-test" in sys.argv:
        return self_test()
    d = load()
    # The case study's "KB of JavaScript" figure is measured here, on every deploy, so it can't go out of date (file is gitignored).
    js = (ROOT / "assets/india-eu-trade.js").read_bytes()
    # js_gz_kb: about what visitors download, as GitHub Pages sends it gzip-compressed (live: 3.9 KB for 10.6 KB on 18 Dec 2026)
    (ROOT / "_data/trade_build.json").write_text(json.dumps({"js_kb": round(len(js) / 1024, 1), "js_gz_kb": round(len(gzip.compress(js, 9)) / 1024, 1)}) + "\n")
    errors, stale = check(d)
    for x in errors:
        print("ERROR ", x)
    for x in stale:
        print("STALE ", x)
    dead = dead_links(d) if {"--links", "--issue"} & set(sys.argv) else []
    for x in dead:
        print("DEAD  ", x)
    changed = watched(d) if {"--links", "--issue"} & set(sys.argv) else []
    for x in changed:
        print("CHANGED", x)
    print(f"India–EU trade data: {len(errors)} error(s), {len(stale)} record(s) over {STALE_DAYS} days old, {len(dead)} dead link(s)"
          + (f", {len(changed)} official page(s) changed." if {"--links", "--issue"} & set(sys.argv) else "."))
    if "--issue" in sys.argv:
        file_issue(report(errors, stale, dead, changed) if errors or stale or dead or changed else "")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
