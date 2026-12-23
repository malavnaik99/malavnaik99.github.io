"""Checks the India–EU trade guide's data (_data/india_eu_trade/*.json), so a typo can't break /india-eu-trade/.

  python3 scripts/trade_check.py              check every record has what the page needs (runs in every deploy)
  python3 scripts/trade_check.py --links      also open every link and re-read the watched official pages
  python3 scripts/trade_check.py --issue      as --links, then open, update or close the GitHub issue (weekly workflow)
  python3 scripts/trade_check.py --self-test  prove the checks catch broken records, changed pages and refused links

Problems that stop the deploy: a missing or malformed field, or a published fact changed with no line in changes.json.
The rest goes in one weekly issue, "India–EU trade guide: needs checking": official pages whose text changed ("watch" in
status.json), dead links, links that couldn't be read, and facts a person should look at again ("recheck_days").
It never changes a fact by itself. Fixes: india-eu-trade/README.md.
"""
import concurrent.futures, datetime, gzip, hashlib, html, json, os, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "_data/india_eu_trade"
REMIND_DAYS = 14  # the issue asks this long before the page's own "may be out of date" note appears
KINDS = {"status": "the deal's status and key numbers", "sources": "places to find partners and trade fairs",
         "in-eu": "duties and rules for Indian goods going into the EU", "eu-in": "duties and rules for EU goods going into India"}
# Official sites that refuse automated visits, the last two only from GitHub's servers (seen 23 Dec 2026). Their refusals are written in the run log but open no issue:
# a person reads these pages when their facts come up for a re-check. A page that is gone (404) is still reported.
ROBOT_BLOCKERS = ("www.consilium.europa.eu", "pib.gov.in", "commerce.gov.in", "dgft.gov.in", "gjepc.org")
ISSUE_TITLE = "India–EU trade guide: needs checking"
UA = {"User-Agent": "Mozilla/5.0 (compatible; malavnaik.com link check; +https://malavnaik.com/india-eu-trade/)"}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
WHEN = re.compile(r"^(day one|year \d+)( to year \d+)?$")  # full_from: "day one", "year 8", "day one to year 11"
ROLES = {"in-exporter", "in-importer", "eu-buyer", "eu-exporter"}
NEEDS = {"buyer", "supplier", "agent", "distributor", "fair", "market"}
COSTS = {"free", "browse", "membership", "paid", "check"}


def load():
    return {n: json.loads((DATA / f"{n}.json").read_text(encoding="utf-8")) for n in ("status", "sectors", "sources", "faq", "changes")}


def https(v):
    return isinstance(v, str) and v.startswith("https://")


def check(d, today=None):
    """Return (errors, stale): errors stop the deploy, stale records only go in the weekly issue."""
    today = today or datetime.date.today()
    errors, stale, due, ended = [], [], {}, []
    limits = d["status"].get("recheck_days", {})
    if set(limits) != set(KINDS) or not all(isinstance(v, int) and v > REMIND_DAYS for v in limits.values()):
        errors.append(f"status.json › recheck_days: give a number of days (over {REMIND_DAYS}) for each of {sorted(KINDS)}")
        limits = dict.fromkeys(KINDS, 90)

    def dated(where, rec, kind):
        v = rec.get("verified_on", "")
        if not DATE.match(str(v)):
            errors.append(f"{where}: verified_on must be a date like 2026-12-17 (found {v!r})")
            return
        age = (today - datetime.date.fromisoformat(v)).days
        if kind and age > limits[kind] - REMIND_DAYS:
            due.setdefault(kind, []).append(v)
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
        dated(w, m, "status")
    for x in d["status"].get("summary", []):
        if not (x.get("text") and https(x.get("source_url"))):
            errors.append("status.json › summary: every line needs text and an https:// source_url")
    for x in d["status"].get("figures", []):
        where = f"status.json › figures › {x.get('value', '?')}"
        if not (x.get("value") and x.get("label") and x.get("kind") and x.get("source_name") and https(x.get("source_url"))):
            errors.append(f"{where}: every figure needs value, label, kind, source_name and an https:// source_url")
        dated(where, x, "status")
    if not any(m.get("bar") for m in d["status"].get("milestones", [])):
        errors.append("status.json: no step has \"bar\": true, so the status bar would be empty")
    for w in d["status"].get("watch", []):
        where = f"status.json › watch › {w.get('name', '?')}"
        if not (https(w.get("page")) and https(w.get("api", w.get("page"))) and re.fullmatch(r"[0-9a-f]{16}", str(w.get("fingerprint", "")))):
            errors.append(f"{where}: needs an https:// page (and api, if it has one) and a 16-character fingerprint")
        dated(where, w, None)  # an unchanged page needs no re-reading

    df = d["status"].get("differs", {})
    for x in df.get("rows", []):
        if not (x.get("what") and x.get("why") and all(x.get(k, {}).get("who") and x[k].get("says") and https(x[k].get("source_url")) for k in "ab")):
            errors.append(f"status.json › differs › {x.get('what', '?')}: needs what, why, and who, says and an https:// source_url for both a and b")
    if df:
        dated("status.json › differs", df, "status")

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
            elif not full.startswith("day one") and not (r.get("year1") and r.get("path")):
                errors.append(f"{rw}: the final duty comes later than day one, so year1 (words) and path (the duty in every year) are needed")
            if r.get("path"):
                path, last = r["path"], int(re.findall(r"\d+", full)[-1]) if re.search(r"\d", full) else 1
                if not all(isinstance(x, (int, float)) for x in path) or [r.get("today_pct") or 0] + path != sorted([r.get("today_pct") or 0] + path, reverse=True):
                    errors.append(f"{rw}: path must be numbers that never go up, starting at or below today_pct")
                elif len(path) != last or path[-1] != r.get("after_pct"):
                    errors.append(f"{rw}: path must have one number for each year up to year {last} and end on after_pct")
                elif f"{path[0]:g}%" not in str(r.get("year1")):
                    errors.append(f"{rw}: year1 must mention the first number in path ({path[0]:g}%)")
            if "quota" in str(r.get("duty_after")) and not r.get("limit"):
                errors.append(f"{rw}: duty_after mentions a quota, so \"limit\" must say how big it is")
            tp, ap = r.get("today_pct"), r.get("after_pct")
            if (tp is None) != (ap is None):
                errors.append(f"{w} › {r.get('label')}: fill in both today_pct and after_pct, or neither")
            elif tp is not None and not (isinstance(tp, (int, float)) and isinstance(ap, (int, float)) and 0 <= ap <= tp):
                errors.append(f"{w} › {r.get('label')}: after_pct must be a number between 0 and today_pct")
        dated(w, c, c.get("direction") if c.get("direction") in KINDS else None)
    for i, x in enumerate(d["sectors"].get("excluded", []), 1):
        w = f"sectors.json › excluded {i}"
        if x.get("direction") not in ("in-eu", "eu-in"):
            errors.append(f"{w}: direction must be \"in-eu\" or \"eu-in\"")
        if not (x.get("text") and https(x.get("source_url"))):
            errors.append(f"{w}: needs text and an https:// source_url")
        dated(w, x, x.get("direction") if x.get("direction") in KINDS else None)

    for k in ("claim", "beyond"):
        for x in d["sectors"].get(k, []):
            w = f"sectors.json › {k} › {x.get('direction')}"
            if x.get("direction") not in ("in-eu", "eu-in") or not all(s.get("text") and https(s.get("source_url")) for s in x.get("steps", x.get("items", [{}]))):
                errors.append(f"{w}: needs a direction, and every line needs text and an https:// source_url")
            dated(w, x, x.get("direction") if x.get("direction") in KINDS else None)
    look = d["sectors"].get("lookup", {})
    if not all(https(look.get(k, {}).get("url")) and look[k].get("name") for k in ("today", "years", "treaty")):
        errors.append("sectors.json › lookup: today, years and treaty each need a name and an https:// url")
    dated("sectors.json › lookup", look, "sources")
    dated("sectors.json › gsp", d["sectors"].get("gsp", {}), "in-eu")

    src = d["sources"]
    ids = [s.get("id") for s in src.get("sources", [])]
    role_needs = {r.get("id"): set(r.get("needs", [])) for r in src.get("roles", [])}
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
        seen = []
        for b in s.get("for") or [{}]:
            if not b.get("roles") or set(b["roles"]) - ROLES or not b.get("needs"):
                errors.append(f"{w}: every \"for\" block needs roles (from {sorted(ROLES)}) and needs")
                continue
            seen += b["roles"]
            for r in b["roles"]:
                if set(b["needs"]) - role_needs.get(r, set()):
                    errors.append(f"{w}: {r} can't have the need {sorted(set(b['needs']) - role_needs.get(r, set()))} (see its \"needs\" under \"roles\")")
            if not 1 <= len(b.get("steps", [])) <= 4:
                errors.append(f"{w}: give each kind of visitor 1 to 4 \"how to use it\" steps")
        if len(seen) != len(set(seen)):
            errors.append(f"{w}: the same visitor is in two \"for\" blocks")
        if s.get("type") not in {x["id"] for x in src.get("types", [])}:
            errors.append(f"{w}: type must be one of the ids in sources.json \"types\"")
        if not s.get("access"):
            errors.append(f"{w}: missing access (one sentence: what a visitor can do without paying or registering)")
        if not s.get("sectors") or set(s["sectors"]) - sector_ids - {"all"}:
            errors.append(f"{w}: sectors must be \"all\" or ids from sectors.json")
        if s.get("cost") not in COSTS:
            errors.append(f"{w}: cost must be one of {sorted(COSTS)}")
        if s.get("group") not in {g["id"] for g in src.get("groups", [])}:
            errors.append(f"{w}: group must be one of the ids in sources.json \"groups\"")
        if s.get("starts") or s.get("ends"):
            if not (DATE.match(str(s.get("starts"))) and DATE.match(str(s.get("ends"))) and s["starts"] <= s["ends"]):
                errors.append(f"{w}: starts and ends must both be dates like 2027-01-12, in that order")
            elif datetime.date.fromisoformat(s["ends"]) < today:
                ended.append(s["id"])  # its date has stopped showing by itself: it can wait for the next look at the sources
        dated(w, s, "sources")
    for r in src.get("roles", []):
        if not r.get("needs") or set(r["needs"]) - NEEDS:
            errors.append(f"sources.json › roles › {r.get('id')}: needs must be from {sorted(NEEDS)}")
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
    for kind, dates in due.items():
        note = datetime.date.fromisoformat(min(dates)) + datetime.timedelta(limits[kind] + 1)
        stale.append(f"**{KINDS[kind][0].upper() + KINDS[kind][1:]}**: {len(dates)} record(s), the oldest last checked on {min(dates)}. "
                     f"The page starts showing \"may be out of date\" on them from {note}. Tell Claude: \"Re-check the India–EU guide: {KINDS[kind]}.\""
                     + (f" These fairs have ended, so look for the next edition's dates on their own sites: {', '.join(ended)}." if kind == "sources" and ended else ""))

    # Every change to a published fact gets a dated line in changes.json, so none happens silently.
    log, now = d["changes"].get("entries", []), facts_fingerprint(d)
    for i, x in enumerate(log, 1):
        if not (DATE.match(str(x.get("date"))) and x.get("what")):
            errors.append(f"changes.json › entry {i}: needs a date and what (one plain sentence)")
    if [x.get("date") for x in log] != sorted((x.get("date") for x in log), reverse=True):
        errors.append("changes.json: put the newest entry first")
    if d["changes"].get("facts") != now:
        errors.append(f"changes.json: a published fact changed (a status step, a key number, a duty or a limit) without being logged. Add a line at the top of "
                      f"\"entries\" saying what changed and why, then set \"facts\" to \"{now}\"")
    return errors, stale


def facts_fingerprint(d):
    """A short fingerprint of the facts readers rely on: status steps, key numbers, duties, limits and exclusions. Wording and sources aren't in it."""
    st, sec = d["status"], d["sectors"]
    keep = lambda x, *ks: [x.get(k) for k in ks]
    facts = [[keep(m, "id", "state", "date", "expected") for m in st.get("milestones", [])], [keep(f, "value", "label") for f in st.get("figures", [])],
             [[c.get("direction"), c.get("sector"), [keep(r, "label", "duty_today", "year1", "path", "duty_after", "full_from", "limit") for r in c.get("rates", [])]] for c in sec.get("cards", [])],
             [keep(x, "direction", "text") for x in sec.get("excluded", [])]]
    return hashlib.sha256(json.dumps(facts, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:16]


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


def open_link(u):
    """What a link answers: "ok", "gone", "refused" (robots aren't welcome) or "failed", and why."""
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40) as r:
            return ("refused", "asks visitors to prove they're human") if r.status == 202 else ("ok", "")
    except urllib.error.HTTPError as e:
        return {404: "gone", 410: "gone", 401: "refused", 403: "refused", 429: "refused", 451: "refused"}.get(e.code, "failed"), f"answers {e.code}"
    except Exception as e:  # no such site, certificate expired, timeout
        return "failed", str(getattr(e, "reason", e))


def check_links(links, opener=open_link, wait=20):
    """Return (dead, unread, known): pages gone, pages that couldn't be read, and refusals from sites known to refuse robots.
    A link that fails is tried three times in all, so a site that is briefly down isn't reported."""
    found, todo = {}, list(links)
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for attempt in range(3):
            if attempt and todo:
                time.sleep(wait)
            found.update(zip(todo, pool.map(opener, todo)))
            todo = [u for u in todo if found[u][0] == "failed"]
    dead, unread, known = [], [], []
    for u, (state, why) in sorted(found.items()):
        host = urllib.parse.urlparse(u).hostname or ""
        if state == "gone":
            dead.append(f"{u} {why} (page gone)")
        elif state == "refused" and any(host == b or host.endswith("." + b) for b in ROBOT_BLOCKERS):
            known.append(f"{u} {why}")
        elif state != "ok":
            unread.append(f"{u} {why}" + (" (it refuses robots)" if state == "refused" else ", three times in a row"))
    return dead, unread, known


def fingerprint(text):
    """A short fingerprint of a page's words (tags and spacing ignored), to notice when an official page changes."""
    words = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", text))).strip()
    return hashlib.sha256(words.encode("utf-8")).hexdigest()[:16]


def official_text(w):
    """The text of a watched page: the Commission press corner's JSON ("api"), or the main part of a web page. "until": stop
    before this heading (news lists change every week). "links": also notice when the documents it links to are replaced."""
    with urllib.request.urlopen(urllib.request.Request(w.get("api", w["page"]), headers=UA), timeout=40) as r:
        raw = r.read().decode("utf-8", "replace")
    return json.loads(raw)["docuLanguageResource"]["htmlContent"] if w.get("api") else main_text(raw, w)


def main_text(raw, w):
    m = re.search(r"(?is)<main[^>]*>(.*?)</main>", raw)
    if not m:
        raise ValueError("the page has no main part: its layout changed")
    text = re.sub(r"(?is)<(script|style|svg|noscript)\b.*?</\1>", " ", m[1])
    if w.get("until"):
        if w["until"] not in text:
            raise ValueError(f"the heading \"{w['until']}\" isn't there any more: the page's layout changed")
        text = text.split(w["until"])[0]
    return text + (" ".join(sorted(re.findall(r'href="(https://circabc[^"]+)"', m[1]))) if w.get("links") else "")


def watched(d, read=official_text):
    """(changed, unread): watched official pages whose text changed since a person last read them, and those that couldn't be read."""
    changed, unread = [], []
    for w in d["status"].get("watch", []):
        for left in (2, 1, 0):
            try:
                fp = fingerprint(read(w))
                break
            except Exception as e:
                fp = None
                if left and read is official_text:
                    time.sleep(10)
                elif not left:
                    unread.append(f"**{w['name']}**: {w['page']} ({getattr(e, 'reason', e)}). This is a watched page: open it yourself and look for news.")
        if fp and fp != w["fingerprint"]:
            changed.append(f"**{w['name']}** changed since {w['verified_on']}: {w['page']}. Look for: {w['look_for']}. Once dealt with, set its `fingerprint` to `{fp}` and `verified_on` to today in `status.json` › `watch`.")
    return changed, unread


def gh(method, path, payload=None):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}{path}", method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json", **UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or "null")


def report(errors, stale, dead, changed=(), unread=(), known=()):
    run = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
    part = lambda title, how, rows: f"### {title}\n{how}\n\n" + "\n".join(f"- [ ] {r}" for r in rows) + "\n\n" if rows else ""
    return ("The weekly check of the India–EU trade guide (malavnaik.com/india-eu-trade/) found something for you. **The live site is fine** and hasn't been changed.\n\n"
            "**Quickest fix:** paste this whole issue into Claude Code and say \"Deal with these India–EU trade items\".\n\n"
            + part("1. An official page changed: read this first", "It may be news, such as the European Parliament's vote or a start date, or only new wording. If a step moved, follow \"When the deal moves a step\" in the README.", list(changed))
            + part("2. Broken data", "The site can't update until this is fixed. Open the file named on each line in `_data/india_eu_trade/` and correct that field.", errors)
            + part("3. Dead links", "Open the link yourself. If the page moved, put the new address in the data file; if the source is gone, remove that record.", dead)
            + part("4. Couldn't be read", "Open each one in your browser. If it loads, nothing is wrong and this line goes away by itself next time. If it doesn't, treat it as a dead link.", list(unread))
            + part("5. Time for a person to look again", "Nothing is wrong yet. Open each record's `source_url`, confirm the facts, then set `verified_on` to today.", stale)
            + (f"<details><summary>{len(known)} official page(s) that always refuse robots (nothing to do now)</summary>\n\n" + "\n".join(f"- {k}" for k in known) + "\n\nRead them in a browser when their facts come up in part 5.\n</details>\n\n" if known else "")
            + f"Full guide: `india-eu-trade/README.md`. This issue updates itself every week and closes itself once everything passes.\nRun log: {run}")


def items(body):
    """The to-do lines of an issue, each known by its link (and, for a changed page, that version of it), so a reworded reason isn't new."""
    out = {}
    for row in re.findall(r"^- \[.\] (.+)$", body or "", re.M):
        link, fp = re.search(r"https://[^\s:]+[^\s:.]", row), re.search(r"`([0-9a-f]{16})`", row)
        out[(link[0] if link else row, fp[1] if fp else "")] = row
    return out


def file_issue(body):
    issues = [i for i in gh("GET", "/issues?state=open&per_page=100") if i["title"] == ISSUE_TITLE and "pull_request" not in i]
    if body and issues:
        had, now = items(issues[0].get("body")), items(body)
        gh("PATCH", f"/issues/{issues[0]['number']}", {"body": body})
        new = [row for k, row in now.items() if k not in had]
        if new:  # GitHub sends no email when an issue is edited, only for a comment
            gh("POST", f"/issues/{issues[0]['number']}/comments", {"body": "New since the last check (the list above is updated):\n\n" + "\n".join(f"- {r}" for r in new)})
    elif body:
        gh("POST", "/issues", {"title": ISSUE_TITLE, "body": body})
    for i in issues if not body else []:
        gh("POST", f"/issues/{i['number']}/comments", {"body": "The weekly check passed: everything is fixed. Closing."})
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
    buyer = next(b for x in bad["sources"]["sources"] for b in x["for"] if b["roles"] == ["eu-buyer"])
    buyer["needs"], buyer["steps"] = ["buyer"], []
    bad["sources"]["sources"].append(dict(good["sources"]["sources"][1]))
    e, stale = check(bad, today=datetime.date(2026, 12, 23))
    text = "\n".join(e)
    for want in ("state must be", "after_pct must be", "url must be an https", "cost must be", "group must be", "used twice", "eu-buyer can't have the need", "1 to 4"):
        assert want in text, f"self-test: the check missed '{want}'"
    t = json.loads(json.dumps(good))
    wine = next(r for c in t["sectors"]["cards"] for r in c["rates"] if r["label"].startswith("Wine"))
    car = next(r for c in t["sectors"]["cards"] for r in c["rates"] if "quota" in r["duty_after"])
    del wine["year1"], car["limit"]
    beer, spirits = (next(r for c in t["sectors"]["cards"] for r in c["rates"] if r["label"] == x) for x in ("Beer", "Spirits"))
    beer["path"].pop()
    spirits["path"][2] = 90
    t["status"]["milestones"][0]["date"] = "2099-01-01"
    e2, _ = check(t)
    for want in ("later than day one", "mentions a quota", "future date", "one number for each year", "never go up"):
        assert any(want in x for x in e2), f"self-test: the check missed '{want}'"
    assert any("2020-01-01" in x and "places to find partners" in x for x in stale), "self-test: an old record wasn't put up for a re-check"
    # Re-checks: nothing is due today; each kind comes up on its own date, two weeks before the page shows its note.
    fresh = json.loads(json.dumps(good))
    day0 = datetime.date(2027, 1, 1)
    def redate(x):
        for v in x.values() if isinstance(x, dict) else x if isinstance(x, list) else ():
            redate(v)
        if isinstance(x, dict) and "verified_on" in x:
            x["verified_on"] = str(day0)
    redate(fresh)
    due = lambda days: sum("record(s)" in x for x in check(fresh, day0 + datetime.timedelta(days))[1])
    first = sorted(v - REMIND_DAYS for v in good["status"]["recheck_days"].values())
    assert [due(first[0])] + [due(x + 1) for x in first] == [0, 1, 2, 3, 4], "self-test: re-checks aren't spread out as planned"
    fair = next(x for x in fresh["sources"]["sources"] if x.get("ends"))
    fair["starts"], fair["ends"] = "2026-01-10", "2026-01-12"
    late = check(fresh, day0 + datetime.timedelta(good["status"]["recheck_days"]["sources"]))[1]
    assert due(1) == 0 and any(fair["id"] in x and "have ended" in x for x in late), "self-test: a past trade fair should wait for the sources' re-check, and be named there"
    # A changed fact must be logged; a changed wording needn't be.
    t = json.loads(json.dumps(good))
    t["sectors"]["cards"][1]["summary"] += " More words."
    assert not check(t)[0], "self-test: a wording change was treated as a changed fact"
    t["status"]["milestones"][3]["expected"] = "April 2027"
    assert any("without being logged" in x for x in check(t)[0]), "self-test: a changed fact went unnoticed"
    assert any("een.ec.europa.eu" in u for u in urls(good)), "self-test: link list is missing sources"
    assert "Broken data" in report(e, stale, []), "self-test: issue text is missing a section"
    # Every watched page: unchanged says nothing; a real change is reported, with what to look for; an unreadable one is listed.
    web = "<html><nav>x</nav><main id='m'><p>Old  text</p><script>1</script><a href=\"https://circabc.europa.eu/a\">Doc</a><h2>Latest news</h2><p>%s</p></main></html>"
    for w in good["status"]["watch"]:
        page = lambda news="", old="Old  text", doc="/a": (web % news).replace("Old  text", old).replace(".eu/a", ".eu" + doc)
        read = lambda raw: (lambda x: raw if x.get("api") else main_text(raw, x))
        one = {"status": {"watch": [dict(w, fingerprint=fingerprint(read(page())(w)))]}}
        assert watched(one, read(page())) == ([], []), f"self-test: {w['name']}: an unchanged page was reported"
        assert w["look_for"] in watched(one, read(page(old="New text")))[0][0], f"self-test: {w['name']}: a change was missed"
        assert bool(watched(one, read(page(news="Vote")))[0]) != bool(w.get("until")), f"self-test: {w['name']}: news handled wrongly"
        assert not w.get("links") or watched(one, read(page(doc="/b")))[0], f"self-test: {w['name']}: a replaced document was missed"
        assert "watched page" in watched(one, lambda x: 1 / 0)[1][0], f"self-test: {w['name']}: an unreadable page was missed"
    # Links: gone, refused, briefly down, always down, and a site known to refuse robots.
    tries = {}
    def opener(u):
        tries[u] = tries.get(u, 0) + 1
        return {"gone": ("gone", "answers 404"), "refuse": ("refused", "answers 403"), "blip": ("failed", "answers 503") if tries[u] < 2 else ("ok", ""),
                "down": ("failed", "timed out"), "ok": ("ok", "")}.get(u.split("/")[-1], ("refused", "answers 403"))
    dead, unread, known = check_links([f"https://a.example/{x}" for x in ("gone", "refuse", "blip", "down", "ok")] + ["https://www.pib.gov.in/x", "https://notpib.gov.in/x"], opener, wait=0)
    assert (len(dead), len(unread), len(known)) == (1, 3, 1), f"self-test: links sorted wrongly: {dead, unread, known}"
    text = report(["e"], ["s"], ["https://d.example/x answers 404"], ["c"], ["https://u.example/x answers 403"], ["k"])
    assert all(x in text for x in ("1. An official", "2. Broken", "3. Dead", "4. Couldn't", "5. Time for", "always refuse")), "self-test: issue text is missing a section"
    # The issue flow, against a pretend GitHub: opens one issue, then updates it, then closes it when all passes.
    global gh
    real, calls, open_issues = gh, [], []
    def fake(method, path, payload=None):
        calls.append((method, path))
        if method == "GET":
            return list(open_issues)
        if method == "POST" and path == "/issues":
            open_issues.append({"number": 7, **payload})
        if method == "PATCH":
            open_issues[0].update(payload)
    gh = fake
    try:
        file_issue("- [ ] https://a.example/x answers 403")
        assert calls[-1] == ("POST", "/issues"), "self-test: a problem should open an issue"
        file_issue("- [ ] https://a.example/x timed out")
        assert calls[-1] == ("PATCH", "/issues/7"), "self-test: the same problem should update the issue quietly"
        file_issue("- [ ] https://a.example/x timed out\n- [ ] **Q&A** changed: https://q.example/x. set `0123456789abcdef`")
        assert calls[-1] == ("POST", "/issues/7/comments"), "self-test: a new problem should add a comment, so GitHub sends an email"
        file_issue("")
        assert calls[-1] == ("PATCH", "/issues/7") and calls[-2] == ("POST", "/issues/7/comments"), "self-test: passing should close it"
    finally:
        gh = real
    print("Self-test passed: broken fields, bad bars, final duties without their timing or limits, targets written as dates, past trade fairs, insecure links, unknown costs, duplicates, old records, unlogged fact changes, changed official pages and refused links are all caught, and the issue opens, updates and closes.")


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
    dead = unread = known = changed = []
    online = {"--links", "--issue"} & set(sys.argv)
    if online:
        dead, unread, known = check_links(urls(d))
        changed, unwatched = watched(d)
        unread = unwatched + unread
    for word, rows in (("DEAD   ", dead), ("UNREAD ", unread), ("REFUSES", known), ("CHANGED", changed)):
        for x in rows:
            print(word, x)
    print(f"India–EU trade data: {len(errors)} error(s), {len(stale)} group(s) due for a re-check"
          + (f", {len(urls(d))} links opened, {len(dead)} dead, {len(unread)} couldn't be read, {len(known)} refuse robots as usual; {len(d['status']['watch'])} official pages watched, {len(changed)} changed." if online else "."))
    if "--issue" in sys.argv:
        file_issue(report(errors, stale, dead, changed, unread, known) if errors or stale or dead or changed or unread else "")
        return 0  # everything found is in the issue; a red run means the check itself broke
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
