"""Weekly health check for malavnaik.com (run by .github/workflows/site-health.yml).

Runs ten checks. For each failing check it opens one GitHub Issue titled "Site health: <check>" (or updates the
one already open); when the check passes again it closes that issue. Without GITHUB_TOKEN it only prints results.

    python3 scripts/site_health.py                    # all checks
    python3 scripts/site_health.py --print-pages      # list the site's pages (for the link checker)
    python3 scripts/site_health.py --self-test        # test the parsing helpers offline
"""
import csv, datetime, hashlib, html, json, os, pathlib, re, sys, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://malavnaik.com"
UA = {"User-Agent": "Mozilla/5.0 (compatible; malavnaik-site-health/1.0; +https://malavnaik.com)"}
MAINT = f"https://github.com/{os.environ.get('GITHUB_REPOSITORY', 'malavnaik99/malavnaik99.github.io')}/blob/main/MAINTENANCE.md"
# Public government data that lists the client as one employer among many; Malav chose to keep it (5 Nov 2026).
# employers.json is built in each deploy and is not in the repo; he allowed the name there, and nowhere else, on 23 Dec 2026.
CLIENT_SCAN_SKIP = {"data/permits/employers.json"}
# Fingerprints (SHA-256) of the employer's client's names, so this file never contains the names themselves.
CLIENT_HASH_ANY_CASE = {
    "3d59f7548e1af2151b64135003ce63c0a484c26b9b8b166a7b1c1805ec34b00a",
    "5ede56738376a8c53a7c99bf275b077a5c10df780a20cf3d8282fd59a2a9fb56",
    "ec8202b6f9fb16f9e26b66367afa4e037752f3c09a18cefab426165e06a424b1",
}
CLIENT_HASH_CAPITALISED = "ea3bd73e2b506e00527232b3ed743c066da83a8e3066f62a71e75eb9b4aa1db6"  # only as a capitalised word: the lowercase form is an HTML tag
BOT_BLOCKING_HOSTS = ("linkedin.com", "medium.com")  # these refuse automated visits, so their tracker rows are listed but not checked


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def fetch(url, follow=True, timeout=30):
    """Return (status, final_url, location_header, body_text); status is an error string if the request failed."""
    opener = urllib.request.build_opener() if follow else urllib.request.build_opener(NoRedirect)
    try:
        r = opener.open(urllib.request.Request(url, headers=UA), timeout=timeout)
        return r.status, r.geturl(), r.headers.get("Location"), r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, url, e.headers.get("Location"), ""
    except Exception as e:  # DNS failure, timeout, TLS error
        return f"no answer ({type(e).__name__}: {str(e)[:80]})", url, None, ""


def sha(word):
    return hashlib.sha256(word.encode()).hexdigest()


def is_client_word(word):
    return sha(word.lower()) in CLIENT_HASH_ANY_CASE or (word[0].isupper() and sha(word.lower()) == CLIENT_HASH_CAPITALISED)


def page_title(body):
    m = re.search(r"<title>(.*?)</title>", body, re.S)
    return html.unescape(m.group(1).strip()) if m else ""


def title_ok(url, page, full):
    """Home and About carry exactly the full branding title; every other page is "<page> | Malav Naik"."""
    if url.rstrip("/") in (SITE, SITE + "/about"):
        return page == full
    return page.endswith(" | Malav Naik") and len(page) > len(" | Malav Naik")


def has_person(body):
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', body, re.S):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        items = data.get("@graph", [data]) if isinstance(data, dict) else data
        if any(isinstance(i, dict) and i.get("@type") == "Person" for i in items):
            return True
    return False


def site_pages():
    status, _, _, body = fetch(SITE + "/sitemap.xml")
    if status != 200:
        raise RuntimeError(f"the sitemap ({SITE}/sitemap.xml) answered {status}")
    return [u for u in re.findall(r"<loc>(.*?)</loc>", body) if not u.lower().endswith(".pdf")]


def scheme_closed_long_ago(front, now):
    """True for a Cost Rental scheme file closed (or fully allocated) over 7 days ago: landlords often take its pages down, and
    that's expected, so its page is left out of the broken-link check. `front` is the file's text."""
    if re.search(r"^status:\s*(closed|fully_allocated)\s*$", front, re.M):
        return True
    m = re.search(r'^closes:\s*["\']?(\d{4}-\d\d-\d\d)', front, re.M)
    return bool(m) and datetime.date.fromisoformat(m.group(1)) < now.date() - datetime.timedelta(days=7)


def pages_to_link_check():
    now = datetime.datetime.now(datetime.timezone.utc)
    old = {f"{SITE}/cost-rental/{f.stem}/" for f in (ROOT / "_cost_rental").glob("*.md")
           if scheme_closed_long_ago(f.read_text(encoding="utf-8"), now)}
    return [u for u in site_pages() if u not in old]


# ---------- the checks: each returns a list of problems (empty = passed) ----------

def check_https():
    problems = []
    status, final, _, _ = fetch(SITE + "/")
    if status != 200:
        problems.append(f"{SITE}/ answered {status} instead of 200 (OK).")
    elif not final.startswith(SITE):
        problems.append(f"{SITE}/ ended up at {final} instead of staying on {SITE}.")
    for url in ("http://malavnaik.com/", "http://www.malavnaik.com/", "https://www.malavnaik.com/"):
        status, final, _, _ = fetch(url)
        if status != 200 or not final.startswith(SITE + "/"):
            problems.append(f"{url} should forward to {SITE}/ but ended at {final} with answer {status}.")
    return problems


def check_titles():
    title = json.loads((ROOT / "identity/identity.json").read_text())["title"]
    problems = []
    for url in site_pages():
        status, _, _, body = fetch(url)
        if status != 200:
            problems.append(f"{url} answered {status}.")
            continue
        if not title_ok(url, page_title(body), title):
            want = f'"{title}"' if url.rstrip("/") in (SITE, SITE + "/about") else '"<page> | Malav Naik"'
            problems.append(f"{url}: title is \"{page_title(body) or '(none)'}\" but should be {want}.")
        if not has_person(body):
            problems.append(f"{url}: the Person profile data (JSON-LD) is missing or broken.")
    return problems


def check_links(report="lychee.json"):
    path = ROOT / report
    if not path.exists():
        return ["The link checker (lychee) didn't produce a report, so links weren't checked."]
    data = json.loads(path.read_text())
    print(f"Link checker: {data.get('total', '?')} links found, {data.get('successful', '?')} OK, {data.get('excludes', '?')} skipped on purpose, {data.get('errors', '?')} broken.")
    broken = {}  # one line per broken link, listing the pages it's on
    for page, fails in (data.get("error_map") or data.get("fail_map") or {}).items():
        for f in fails:
            status = f.get("status", {})
            reason = status.get("text") or status.get("code") or status
            entry = broken.setdefault(f.get("url"), {"reason": reason, "pages": []})
            if "cached" not in str(reason).lower():
                entry["reason"] = reason
            entry["pages"].append(page)
    return [f"{url} → {b['reason']} (on {len(b['pages'])} page(s), e.g. {b['pages'][0]})" for url, b in broken.items()]


def check_profiles():
    problems, notes = [], []
    with open(ROOT / "backlinks/tracker.csv", newline="") as fh:
        for row in csv.DictReader(fh):
            if row["status"].strip() != "live" or not row["my_profile_url"].strip():
                continue
            url = row["my_profile_url"].strip()
            if any(h in url for h in BOT_BLOCKING_HOSTS):
                notes.append(f"{row['platform']}: {url} blocks automated checks; check it by hand now and then.")
                continue
            status, _, _, body = fetch(url)
            if status != 200:
                problems.append(f"{row['platform']}: {url} answered {status}.")
            elif "malavnaik.com" not in body:
                problems.append(f"{row['platform']}: {url} loads but no longer contains a link to malavnaik.com.")
    check_profiles.notes = notes
    return problems


def check_cname():
    path = ROOT / "CNAME"
    if not path.exists():
        return ["The CNAME file is missing."]
    content = path.read_text().strip()
    return [] if content == "malavnaik.com" else [f'The CNAME file says "{content}" instead of "malavnaik.com".']


def check_client():
    problems = []
    for f in sorted(ROOT.rglob("*")):
        rel = f.relative_to(ROOT).as_posix()
        if f.is_dir() or rel.startswith(".git/") or rel in CLIENT_SCAN_SKIP or rel == "lychee.json":
            continue
        raw = f.read_bytes()
        if b"\0" in raw[:4096]:  # binary file (images, PDF)
            continue
        for n, line in enumerate(raw.decode("utf-8", "replace").splitlines(), 1):
            if any(is_client_word(w) for w in re.findall(r"[A-Za-z]+", line)):
                problems.append(f"{rel}, line {n}")
    return problems


def repeated_photos(posts):
    """posts: {file name: text}. Malav wants each post to show its own photo of him, never one another post uses."""
    used = {}
    for name, text in sorted(posts.items()):
        for photo in sorted(set(re.findall(r"/images/(malav-naik-[\w-]+\.(?:jpg|jpeg|png|webp))", text))):
            used.setdefault(photo, []).append(name)
    return [f"{photo} is on {len(names)} posts: {', '.join(names)}" for photo, names in used.items() if len(names) > 1]


def check_post_photos():
    return repeated_photos({f.name: f.read_text(encoding="utf-8") for f in (ROOT / "_posts").glob("*.md")})


def check_sky():
    """The home page sky's live data (the pipeline's "latest" file) must be under two hours old. Skipped until switched on."""
    url = json.loads((ROOT / "_data/sky_live.json").read_text()).get("url")
    if not url:
        check_sky.notes = ["Bike sky: live data is not switched on yet (_data/sky_live.json has no url), so the page shows the saved snapshot."]
        return []
    status, _, _, body = fetch(url)
    if status != 200:
        return [f"{url} answered {status} instead of 200 (OK)."]
    try:
        made = json.loads(body)["generated_utc"]
        age = (datetime.datetime.now(datetime.timezone.utc) - datetime.datetime.fromisoformat(made.replace("Z", "+00:00"))).total_seconds() / 3600
    except Exception as e:
        return [f"{url} isn't the expected data file ({type(e).__name__}: {e})."]
    return [] if age <= 2 else [f"The newest bike data was made at {made}, {age:.1f} hours ago; it should be under 2 hours."]


def permit_problems(period, shown, today):
    """period: the last month in _data/permits.json ("2026-11"); shown: the same on the live page, or None."""
    y, m = map(int, period.split("-"))
    month_after = datetime.date(y + m // 12, m % 12 + 1, 1)
    out = []
    if (today - month_after).days > 45:  # new workbooks usually come in the first days of the next month
        out.append(f"The newest employment permit figures cover {period}, and that month ended {(today - month_after).days} days ago.")
    if shown != period:
        out.append(f"/employment-permits/ shows figures to {shown or 'an unknown month'}, but the saved figures go to {period}.")
    return out


def check_permits():
    """/employment-permits/ must be up to date: the monthly job ran, and what it saved reached the live page."""
    status, _, _, page = fetch(SITE + "/employment-permits/")
    if status != 200:
        return [f"/employment-permits/ answered {status} instead of 200 (OK)."]
    shown = re.search(r'"built":"(\d{4}-\d\d)"', page)
    return permit_problems(json.loads((ROOT / "_data/permits.json").read_text())["to"], shown and shown.group(1), datetime.date.today())


def check_pipeline_tests():
    """The home page's "N automatic data tests" must match the pipeline's run log (read at each deploy)."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import pipeline_tests
    status, _, _, body = fetch(pipeline_tests.RUN_LOG)
    if status != 200:
        return [f"The pipeline's run log ({pipeline_tests.RUN_LOG}) answered {status} instead of 200 (OK), so deploys keep the last known count."]
    try:
        want = pipeline_tests.read(body)["tests_total"]
    except ValueError as e:
        return [f"The pipeline's run log isn't in the expected form: {e}"]
    status, _, _, home = fetch(SITE + "/")
    shown = re.search(r'<b>(\d+)</b> <span class="k">automatic data tests', home)
    if status != 200 or not shown:
        return [f"Couldn't find the \"automatic data tests\" number on the home page (status {status})."]
    return [] if int(shown.group(1)) == want else [f"The home page says {shown.group(1)} data tests; the pipeline's run log says {want}."]


def check_translations():
    """The Gujarati and Hindi guides repeat a few numbers and labels from the English tools; those must still be there."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import i18n_check
    return i18n_check.drift(i18n_check.load("en"), lambda p: fetch(SITE + "/" + p.removesuffix("index.html"))[3])


CHECKS = [
    ("Translated guides differ from the English tools", check_translations,
     "A Gujarati or Hindi guide mentions a number or a button that the English tool no longer shows.",
     "The English tool changed (a new income limit, a renamed button, one more council), and the guides are written separately.",
     "1. Ask Claude: \"Site health says the translated guides differ from the English tools: <paste the list>. Please update _data/i18n/en.yml, gu.yml and hi.yml.\"\n2. If the change is in a rule or an amount, read the Gujarati and Hindi lines yourself before saying publish."),
    ("Site not loading", check_https,
     "malavnaik.com didn't load over HTTPS, or the http:// / www addresses don't forward to it.",
     "GitHub Pages is down or re-deploying, the custom domain was removed in GitHub → Settings → Pages, or a Cloudflare DNS setting changed.",
     "1. Wait 15 minutes and click **Run workflow** on the Site health action; outages often fix themselves.\n2. GitHub → this repo → **Settings → Pages**: *Custom domain* must say `malavnaik.com` with a green tick, and **Enforce HTTPS** ticked.\n3. Cloudflare → malavnaik.com → **DNS**: the records pointing to GitHub must still be there. Don't change them yourself; ask Claude with a screenshot.\n4. If only the www address fails: Cloudflare needs a `www` record or a redirect rule. Ask Claude."),
    ("Page title or profile data missing", check_titles,
     "At least one page doesn't show the exact title from identity.json, or lost its hidden \"Person\" profile data (used by Google and AI assistants).",
     "A recent change to a page, `_config.yml`, `_layouts/default.html`, `_includes/schema.html` or `identity/identity.json`.",
     "1. Look at the list below to see which pages.\n2. Open this repo's **Commits** list and find the change made just before the problem started.\n3. Ask Claude: \"Site health says the title or profile data is missing on these pages: <paste the list>. Please fix it.\"\n4. Or undo the last change: see *Roll back a bad change* in MAINTENANCE.md."),
    ("Broken links", check_links,
     "Some links on malavnaik.com lead to a page that no longer exists or doesn't answer.",
     "An outside site moved or deleted a page, a project repo was renamed or made private, or a typo in a new post.",
     "1. Open each broken link below to confirm it's really broken (some sites are briefly down).\n2. If it is: ask Claude \"Fix these broken links on my site: <paste the list>\". It will update or remove them.\n3. If a link to your own GitHub repo fails, check the repo is still **Public**."),
    ("Profile no longer links to malavnaik.com", check_profiles,
     "A profile marked `live` in backlinks/tracker.csv no longer loads or no longer links to malavnaik.com.",
     "You changed the profile, the platform changed its page layout or address, or the account was suspended.",
     "1. Open the profile below while signed in and check the **Website** field still says `https://malavnaik.com`.\n2. Fix it on the platform, or, if you closed that account, change its row in `backlinks/tracker.csv` from `live` to `rejected`.\n3. Click **Run workflow** on the Site health action to re-check."),
    ("CNAME file changed", check_cname,
     "The `CNAME` file, which tells GitHub Pages to serve the site at malavnaik.com, is missing or changed.",
     "Someone edited or deleted it, or GitHub → Settings → Pages had its custom domain changed (GitHub rewrites this file).",
     "1. GitHub → **Settings → Pages** → *Custom domain*: type `malavnaik.com` → **Save**. GitHub recreates the file.\n2. Re-run this check. Don't change Cloudflare settings without asking Claude first."),
    ("Employment permit figures are old", check_permits,
     "The figures on /employment-permits/ are out of date. What the page shows is still correct for the period it names.",
     "The Department published late, GitHub skipped all four monthly runs, a new edition failed a check, or the deploy after it didn't run.",
     "1. Is there also an open issue \"Employment permits: monthly save failed\"? Follow that one first.\n2. Look at the Department's page: https://enterprise.gov.ie/en/what-we-do/workplace-and-skills/employment-permits/statistics/. If its newest file covers the same month as ours, it's late: do nothing, this issue closes itself.\n3. Otherwise: **Actions → Employment permits save → Run workflow**.\n4. If the list below says the live page is behind the saved figures: **Actions → Deploy site to Pages → Run workflow**."),
    ("Bike sky data is old", check_sky,
     "The live bike data behind the home page sky is more than two hours old, so visitors see the saved snapshot instead.",
     "The Dublin bikes pipeline (malavnaik99/dublin-data-pipeline) stopped running or stopped publishing its small \"latest\" file.",
     "1. Open the pipeline repo → **Actions** → **Collect data**. If its runs are green but hours apart instead of every 15 minutes, the free **cron-job.org** job that starts it every 15 minutes is off: sign in at cron-job.org, open your cronjobs, switch the job back on and look at its last result (a 401 or 403 there means the GitHub token it uses has expired: make a new one). Click **Run workflow** to get fresh data straight away.\n1b. If it says *This workflow was disabled manually*, it paused itself after 3 failed runs in a row: click **Enable workflow**, then **Run workflow**. Then also check the cron-job.org job as in step 1. The live data is back within the hour.\n2. If its runs are green with a *Bike feed down* warning, the city's bike data service (JCDecaux) is down: nothing to do, collection resumes by itself.\n3. If runs are red, ask Claude: \"The bike pipeline failed with this error: <paste it>\".\n4. Nothing on malavnaik.com is broken meanwhile: the sky shows the saved snapshot and says so.\n5. To stop these alerts for good, empty the `url` in `_data/sky_live.json`."),
    ("Data test count out of date", check_pipeline_tests,
     "The number of automatic data tests shown on the site doesn't match the Dublin bikes pipeline, or the pipeline's run log couldn't be read.",
     "The pipeline gained or lost a test and the site hasn't been rebuilt since, or Hugging Face (where the run log lives) was down or the file moved.",
     "1. GitHub → this repo → **Actions → Deploy site to Pages → Run workflow**. Each deploy reads the current count, so this usually fixes it.\n2. If the problem says the run log couldn't be read, check the pipeline repo (malavnaik99/dublin-data-pipeline) → **Actions** for a red run, and that `run_log.json` still exists in the Hugging Face dataset Malavnaik/dublin-bikes-weather-marts.\n3. Nothing else on the site is affected: it shows the last known count meanwhile.\n4. Otherwise ask Claude and paste this issue."),
    ("Same photo on two posts", check_post_photos,
     "Two or more blog posts show the same photo of you. Each post should have its own photo that no other post uses.",
     "A new post (from the blog bot or added by hand) picked a photo that an older post already uses.",
     "1. Look at the list below to see which photo and which posts.\n2. Ask Claude: \"Give the newest of these posts an unused photo: <paste the list>\". It picks a photo from `images/` that no page uses yet and writes its description.\n3. The issue closes by itself on the next check once each photo is on one post only."),
    ("Employer's client named in the repo", check_client,
     "A file in this repo mentions the company your employer's client is, which your rules forbid anywhere.",
     "New text (a post, a page, notes or code) used the company's name instead of \"a global technology client\".",
     "1. Open each file and line listed below.\n2. Replace the name with **a global technology client**, or ask Claude: \"Remove the client name from these places: <paste the list>\".\n3. If it was in a published page, the fix goes live automatically once it's on `main`."),
]


# ---------- GitHub Issues ----------

def gh(method, path, payload=None):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}{path}", method=method,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Accept": "application/vnd.github+json",
                 "X-GitHub-Api-Version": "2022-11-28", **UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read() or "null")


def open_health_issues():
    found, page = {}, 1
    while True:
        batch = gh("GET", f"/issues?state=open&per_page=100&page={page}")
        for i in batch:
            if "pull_request" not in i and i["title"].startswith("Site health: "):
                found[i["title"]] = i["number"]
        if len(batch) < 100:
            return found
        page += 1


def issue_body(what, cause, fix, problems, run_url):
    shown = "\n".join(f"- {p}" for p in problems[:50]) + (f"\n- …and {len(problems) - 50} more" if len(problems) > 50 else "")
    return (f"**What broke:** {what}\n\n**Likely cause:** {cause}\n\n**How to fix it:**\n{fix}\n\n"
            f"**Details** (checked {datetime.datetime.now(datetime.timezone.utc):%d %b %Y %H:%M} UTC):\n{shown}\n\n"
            f"This issue updates itself while the problem continues and closes itself once the check passes.\n"
            f"Run log: {run_url} · Full guide: {MAINT}")


def main(only=None):
    results = []
    for name, fn, what, cause, fix in CHECKS:
        if only and name != only:
            continue
        if name == "Broken links" and os.environ.get("GITHUB_EVENT_NAME") == "workflow_run":
            continue  # after a publish the slow link check is left out (site-health.yml); an open issue about links stays open
        try:
            problems = fn()
        except Exception as e:  # a check that crashes counts as a failure, never a silent pass
            problems = [f"The check itself couldn't run: {type(e).__name__}: {e}"]
        if os.environ.get("SITE_HEALTH_FORCE_FAIL") == name:  # used only to test the issue flow
            problems = problems + ["TEST: this failure was forced on purpose to test the alert. Ignore it."]
        results.append((name, what, cause, fix, problems))
        print(f"{'PASS' if not problems else 'FAIL'}  {name}" + "".join(f"\n      - {p}" for p in problems[:20]))
    for note in getattr(check_profiles, "notes", []) + getattr(check_sky, "notes", []):
        print(f"NOTE  {note}")

    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as fh:
            fh.write("## Site health\n\n| Check | Result |\n|---|---|\n")
            fh.writelines(f"| {n} | {'✅ passed' if not p else f'❌ {len(p)} problem(s)'} |\n" for n, _, _, _, p in results)

    if os.environ.get("GITHUB_TOKEN") and os.environ.get("GITHUB_REPOSITORY"):
        run_url = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ['GITHUB_REPOSITORY']}/actions/runs/{os.environ.get('GITHUB_RUN_ID', '')}"
        existing = open_health_issues()
        for name, what, cause, fix, problems in results:
            title, number = f"Site health: {name}", existing.get(f"Site health: {name}")
            if problems and number:
                gh("PATCH", f"/issues/{number}", {"body": issue_body(what, cause, fix, problems, run_url)})
                print(f"Updated issue #{number}: {title}")
            elif problems:
                number = gh("POST", "/issues", {"title": title, "body": issue_body(what, cause, fix, problems, run_url)})["number"]
                print(f"Opened issue #{number}: {title}")
            elif number:
                gh("POST", f"/issues/{number}/comments", {"body": f"✅ This check passed again ({run_url}). Closing automatically."})
                gh("PATCH", f"/issues/{number}", {"state": "closed", "state_reason": "completed"})
                print(f"Closed issue #{number}: {title}")
    return 1 if any(p for *_, p in results) else 0


def self_test():
    d = datetime.datetime(2026, 12, 20, tzinfo=datetime.timezone.utc)
    assert scheme_closed_long_ago('closes: "2026-12-09T12:00:00+00:00"', d) and not scheme_closed_long_ago('closes: "2026-12-15"', d)
    assert scheme_closed_long_ago("status: fully_allocated\ncloses: 2027-01-09", d) and not scheme_closed_long_ago("name: x", d)
    assert scheme_closed_long_ago("closes: '2026-12-09T12:00:00+00:00'", d)   # as the robot writes it
    assert page_title("<html><title>A &amp; B</title></html>") == "A & B"
    full = "Malav Naik | Data & GenAI Engineer | Dublin, Ireland"
    assert title_ok(SITE + "/", full, full) and title_ok(SITE + "/about/", full, full)
    assert not title_ok(SITE + "/about/", "About | Malav Naik", full)
    assert not title_ok(SITE + "/about/", "About " + full, full)  # About is exactly the branding title
    assert title_ok(SITE + "/rent/", "Irish Rent Reality Check | Malav Naik", full) and not title_ok(SITE + "/rent/", " | Malav Naik", full)
    assert has_person('<script type="application/ld+json">{"@graph":[{"@type":"Person"}]}</script>')
    assert not has_person('<script type="application/ld+json">{broken</script>')
    assert not is_client_word("meta") and not is_client_word("Metadata") and not is_client_word("Data")
    assert all(not is_client_word(w) for w in ["Google", "Accenture", "Anthropic", "OpenAI", "Airbnb"])
    assert repeated_photos({"a.md": 'image: "/images/malav-naik-x.jpg"\n![x](/images/malav-naik-x.jpg)', "b.md": "/images/malav-naik-y.jpg"}) == []
    assert repeated_photos({"a.md": "/images/malav-naik-x.jpg", "b.md": "/images/malav-naik-x.jpg"}) == ["malav-naik-x.jpg is on 2 posts: a.md, b.md"]
    assert check_cname() == [] and (ROOT / "backlinks/tracker.csv").exists()
    day = datetime.date
    assert permit_problems("2026-11", "2026-11", day(2027, 1, 15)) == [] and len(permit_problems("2026-11", "2026-11", day(2027, 1, 16))) == 1
    assert permit_problems("2026-12", "2026-12", day(2027, 2, 15)) == [] and "unknown" in permit_problems("2026-12", None, day(2027, 1, 5))[0]
    assert "shows figures to 2026-11" in permit_problems("2026-12", "2026-11", day(2027, 1, 5))[0]
    assert any(n == "Bike sky data is old" for n, *_ in CHECKS) and any(n == "Data test count out of date" for n, *_ in CHECKS)
    print("Self-test passed.")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    elif "--only" in sys.argv:  # one check by name, e.g. the hourly bike-sky check
        sys.exit(main(only=sys.argv[sys.argv.index("--only") + 1]))
    elif "--print-pages" in sys.argv:
        print(" ".join(pages_to_link_check()))
    else:
        sys.exit(main())
