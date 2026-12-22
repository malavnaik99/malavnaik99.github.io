"""Before each build: copy identity/identity.json into _data/ (so pages can read it) and stop the deploy if
the site has drifted from it. Run from the repo root: python3 scripts/check_identity.py"""
import json, pathlib, re, shutil, sys

root = pathlib.Path(__file__).resolve().parent.parent
identity = json.loads((root / "identity/identity.json").read_text())
shutil.copy(root / "identity/identity.json", root / "_data/identity.json")

problems = []
config_title = re.search(r"^title: (.+)$", (root / "_config.yml").read_text(), re.M).group(1).strip()
if config_title != identity["title"]:
    problems.append(f'_config.yml title is "{config_title}" but identity.json says "{identity["title"]}".')

home_title = re.search(r'^title: "(.+)"$', (root / "index.md").read_text(), re.M).group(1)
if home_title != identity["title"]:
    problems.append(f'index.md title is "{home_title}" but identity.json says "{identity["title"]}".')

# Old wording that must not come back (old title, private email).
banned = ["AI Automation Engineer", "malavnaikie@gmail.com"]
for f in root.rglob("*"):
    if f.is_dir() or ".git" in f.parts or f.parts[len(root.parts)] in ("docs", "_site", "identity") or f.suffix in (".png", ".jpg", ".pdf", ".xlsx", ".ico", ".webp", ".parquet"):
        continue
    if f.name in ("CLAUDE.md", "check_identity.py"):
        continue
    text = f.read_text(errors="ignore")
    problems += [f"{f.relative_to(root)} still contains \"{b}\"." for b in banned if b in text]

# Work eligibility: only through identity.json, and only complete. Never a visa line typed into a page, never an identifier.
we = identity["work_eligibility"]
if we["publish"] and not all(we[k] for k in ("country", "statement", "verified", "review_by")):
    problems.append("identity.json work_eligibility has publish: true, but needs a statement, a verified date and a review_by date.")
private = re.compile(r"(?i)\bstamp ?\d|\bvisa status|\beligible to work|\bpassport\b|\bIRP\b|\bPPS ?N?\b|permit (number|no\b|ref)")
for name in ("resume/index.html", "about.md", "now.md", "contact.md", "_data/journey.yml"):
    problems += [f'{name} has "{m.group(0)}": work eligibility is shown only from identity.json (work_eligibility).'
                 for m in [private.search((root / name).read_text())] if m]
if re.search(r"(?i)\bstamp ?\d[\w]*\b.*\d{4}|passport|\bIRP\b|\bPPS|\b[A-Z]{2,3}\d{5,}", we["statement"] or ""):
    problems.append("identity.json work_eligibility.statement has an expiry date or an identifier in it. Leave both out.")

if problems:
    print("The site no longer matches identity/identity.json:\n- " + "\n- ".join(problems))
    sys.exit(1)
print("Identity check passed.")
