"""Is the résumé PDF the same as the résumé page? The PDF is a saved file, so it goes stale when a job, skill or project changes.

    python3 scripts/resume_check.py _site          compare (every deploy, after Jekyll)
    python3 scripts/resume_check.py _site --save   after printing: check the PDF's own text and remember the page it came from
                                                   (scripts/resume_pdf.js runs this; needs pdftotext)
"""
import hashlib, html, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PDF, SAVED = ROOT / "resume/malav-naik-resume.pdf", ROOT / "_data/resume_pdf.json"


def letters(text):
    return re.sub(r"[^a-z0-9€%&@+]", "", html.unescape(text).lower())


def page_text(site):
    """The printed part of the page: no menus, nothing marked noprint."""
    page = (pathlib.Path(site) / "resume/index.html").read_text()
    cv = page[page.index('<div class="cv">'):page.index("</main>")]
    return letters(re.sub(r"<[^>]+>", " ", re.sub(r'<p class="[^"]*noprint[^"]*">.*?</p>', "", cv, flags=re.S)))


def sha(data):
    return hashlib.sha256(data).hexdigest()


if __name__ == "__main__":
    text = page_text(sys.argv[1])
    if "--save" in sys.argv:
        pdf = letters(subprocess.run(["pdftotext", "-raw", PDF, "-"], check=True, capture_output=True, text=True).stdout)
        if sorted(pdf) != sorted(text):  # same letters: a PDF puts a date on the line in its own order
            sys.exit(f"The PDF's text isn't the page's ({len(pdf)} letters against {len(text)}).")
        SAVED.write_text(json.dumps({"page": sha(text.encode()), "pdf": sha(PDF.read_bytes())}, indent=1) + "\n")
        print("Résumé PDF matches the page.")
    elif json.loads(SAVED.read_text()) != {"page": sha(text.encode()), "pdf": sha(PDF.read_bytes())}:
        sys.exit("The résumé page changed, but its PDF (resume/malav-naik-resume.pdf) didn't. Ask Claude: \"Re-print the résumé PDF.\" "
                 "(build the site, then: node scripts/resume_pdf.js _site)")
    else:
        print("Résumé PDF matches the page.")
