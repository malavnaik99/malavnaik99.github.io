#!/usr/bin/env python3
"""Checks the Gujarati and Hindi pages. How translations work: docs/MULTILINGUAL_GUIDE.md.

  python3 scripts/i18n_check.py              every deploy: gu.yml and hi.yml say everything en.yml says, with the same numbers and labels
  python3 scripts/i18n_check.py _site        after the build: the pages exist, are in the right language, and only checked ones reach Google
  python3 scripts/i18n_check.py --sheet      rewrite REVIEW-translations.md, the side-by-side list for the person who checks them
  python3 scripts/i18n_check.py --self-test

If the English tools change a number or label that a guide repeats, drift() finds it. That is a warning here and a GitHub Issue from the
weekly Site health check, never a stopped deploy: some of those numbers come from data that updates by itself.
"""
import html
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = {"gu": r"[\u0A80-\u0AFF]", "hi": r"[\u0900-\u097F]"}
NAME = {"gu": "Gujarati", "hi": "Hindi"}
# The English pages (and scripts, for words a script writes) each guide describes.
SOURCES = {"rent": ["rent/index.html", "assets/rent.js"],
           "cost-rental": ["cost-rental/index.html", "cost-rental/eligibility/index.html", "cost-rental/how-to-apply/index.html", "assets/cost-rental.js"],
           "employment-permits": ["employment-permits/index.html", "assets/permits.js"],
           "free-parking": ["free-parking/index.html", "assets/islands/parkingmap.js"],
           "india-eu-trade": ["india-eu-trade/index.html"]}


def load(lang):
    return yaml.safe_load((ROOT / f"_data/i18n/{lang}.yml").read_text(encoding="utf-8"))


def leaves(x, path=""):
    if isinstance(x, dict):
        for k, v in x.items():
            yield from leaves(v, f"{path}.{k}" if path else str(k))
    elif isinstance(x, list):
        for i, v in enumerate(x):
            yield from leaves(v, f"{path}[{i + 1}]")
    else:
        yield path, "" if x is None else str(x)


numbers = lambda t: sorted(n.rstrip(".,") for n in re.findall(r"\d[\d,.]*", t))
labels = lambda t: sorted(re.findall(r"“([^”]+)”", t))
slots = lambda t: sorted(re.findall(r"\[[a-z]+\]", t))


def compare(en, other, lang):
    """Problems in one language file, measured against en.yml."""
    out, a, b = [], dict(leaves(en)), dict(leaves(other))
    for k in a.keys() - b.keys():
        if not k.startswith("nav"):
            out.append(f"{lang}.yml has no '{k}' (English: {a[k][:60]!r})")
    out += [f"{lang}.yml has '{k}', which en.yml doesn't" for k in b.keys() - a.keys() if not k.startswith("nav")]
    for k in a.keys() & b.keys():
        e, t = a[k], b[k]
        if not t.strip():
            out.append(f"{lang}.yml '{k}' is empty")
        elif re.search(r"\.words\[\d+\]\[1\]$", k):  # the English word being explained
            if e != t:
                out.append(f"{lang}.yml '{k}' must stay {e!r}, not {t!r}")
        else:
            if not re.search(SCRIPT[lang], t):
                out.append(f"{lang}.yml '{k}' isn't in {NAME[lang]}: {t[:60]!r}")
            for what, f in (("numbers", numbers), ("tool labels in “ ”", labels), ("[..] places", slots)):
                if f(e) != f(t):
                    out.append(f"{lang}.yml '{k}': {what} differ. English {f(e)}, {NAME[lang]} {f(t)}")
    return sorted(out)


def drift(en, read):
    """Numbers and labels in the guides that the English tools no longer show. read(path) gives a page's text."""
    out = []
    for tool, guide in en["guides"].items():
        text = "\n".join(read(p) for p in SOURCES[tool])
        # Without its tags, plus the placeholders and labels that sit inside them.
        text = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", text) + " ".join(re.findall(r'(?:placeholder|aria-label)="([^"]*)"', text))).split())
        for k, t in leaves(guide):
            for n in numbers(t):
                if not re.search(rf"(?<![\d,.]){re.escape(n)}(?![\d]|,\d)", text):
                    out.append(f"{tool}: the guide says {n} ('{t[:70]}…'), but the English tool doesn't.")
            for label in labels(t):
                if label not in text:
                    out.append(f"{tool}: the guide names “{label}”, but the English tool has no such words.")
        for word, _ in guide["words"]:
            if word.lower() not in text.lower():
                out.append(f"{tool}: the guide explains “{word}”, but the English tool doesn't use it.")
    return out


def built(site):
    """Problems in the built pages."""
    out, rows = [], yaml.safe_load((ROOT / "_data/translations.yml").read_text(encoding="utf-8"))
    sitemap = (site / "sitemap.xml").read_text(encoding="utf-8")
    for row in rows:
        done = [x for x in ("gu", "hi") if row[x]]
        for lang in ("en", "gu", "hi"):
            url = ("" if lang == "en" else "/" + lang) + row["path"]
            f = site / url.strip("/") / "index.html"
            if not f.exists():
                out.append(f"{url} is in _data/translations.yml but wasn't built")
                continue
            page = f.read_text(encoding="utf-8")
            head, ready = page.split("</head>")[0], lang == "en" or bool(row[lang])
            if f'<html lang="{lang}"' not in page:
                out.append(f"{url} doesn't say it is in '{lang}'")
            if f'<link rel="canonical" href="https://malavnaik.com{url}"' not in head:
                out.append(f"{url} has the wrong canonical address")
            if ("noindex" in head) == ready:
                out.append(f"{url} is {'hidden from' if ready else 'open to'} search engines, but its translation is {'' if ready else 'not '}checked")
            if (f"<loc>https://malavnaik.com{url}</loc>" in sitemap) != ready:
                out.append(f"{url} is {'missing from' if ready else 'in'} the sitemap")
            want = {"en", "x-default", *done} if done and ready else set()
            got = set(re.findall(r'<link rel="alternate" hreflang="([^"]+)"', head))
            if got != want:
                out.append(f"{url} names the languages {sorted(got)}, expected {sorted(want)}")
            if lang == "en":
                continue
            title = re.search(r"<title>(.*?)</title>", head, re.S)[1]
            desc = re.search(r'<meta name="description" content="([^"]*)"', head)
            for what, t in (("title", title), ("description", desc[1] if desc else "")):
                if not re.search(SCRIPT[lang], t):
                    out.append(f"{url}: its {what} isn't in {NAME[lang]}")
            if not title.endswith(" | Malav Naik"):  # the rule for every page (check_titles in site_health.py)
                out.append(f"{url}: its title must end with ' | Malav Naik': {title!r}")
            body = re.sub(r'<(script|style|svg)\b.*?</\1>|<(\w+)[^>]* lang="en"[^>]*>.*?</\2>', " ", page.split("<main", 1)[1], flags=re.S)
            text = html.unescape(re.sub(r"<[^>]+>", "\n", body))
            for bad in re.findall(r"\[[a-z]+\]|\{\{|(?:\b[a-z]{2,}\b[ ,]+){3,}\w+", re.sub(r"“[^”]+”", "", text)):
                out.append(f"{url} shows untranslated text: '{bad.strip()[:70]}'")
    return out


def sheet():
    en, rows = load("en"), yaml.safe_load((ROOT / "_data/translations.yml").read_text(encoding="utf-8"))
    out = ["# Translations to check", "",
           "Written by `python3 scripts/i18n_check.py --sheet`. Never published. Read each line beside its English. When a page is right, tell Claude,",
           "for example \"mark Gujarati /rent/ checked\". To change a line, say which one and what it should be.", ""]
    for lang in ("gu", "hi"):
        t = dict(leaves(load(lang)))
        out += [f"## {NAME[lang]}", ""] + [f"- [{'x' if r[lang] else ' '}] /{lang}{r['path']}" + (f", checked {r[lang]}" if r[lang] else "") for r in rows] + [""]
        parts = {}
        for k, v in leaves(en):
            if k in t and not k.startswith(("nav", "name", "short")) and v != t[k]:
                parts.setdefault(".".join(k.split(".")[:2]) if k.startswith("guides") else k.split(".")[0] if k.split(".")[0] in ("home", "tools", "guide", "chrome") else "shared words", []).append((v, t[k]))
        for part, pairs in parts.items():
            out += [f"### {NAME[lang]}: {part}", "", "| English | " + NAME[lang] + " |", "|---|---|"]
            out += ["| " + " | ".join(x.replace("|", "\\|") for x in p) + " |" for p in pairs] + [""]
    (ROOT / "REVIEW-translations.md").write_text("\n".join(out), encoding="utf-8")


def self_test():
    en = {"a": "Pay €66,000 in “Homes”", "w": {"words": [["Free", "No charge"]]}, "f": "to [when]"}
    ok = {"a": "“Homes”માં €66,000 ભરો", "w": {"words": [["Free", "ચાર્જ નથી"]]}, "f": "[when] સુધી"}
    assert compare(en, ok, "gu") == [], compare(en, ok, "gu")
    for change, word in (({"a": "“Homes”માં €59,000 ભરો"}, "numbers"), ({"a": "“ઘરો”માં €66,000 ભરો"}, "labels"), ({"f": "સુધી"}, "places"),
                         ({"a": ""}, "empty"), ({"f": "to [when]"}, "isn't in"), ({"w": {"words": [["મફત", "ચાર્જ નથી"]]}}, "must stay"), ({"x": "વધુ"}, "doesn't")):
        assert any(word in p for p in compare(en, {**ok, **change}, "gu")), (change, word)
    assert any("no 'a'" in p for p in compare(en, {k: v for k, v in ok.items() if k != "a"}, "gu"))
    guides = {"guides": {"rent": {"know": ["Up to 48 hours in “Homes”"], "words": [["Free", "x"]]}}}
    assert drift(guides, lambda p: "<b>Free</b> homes: 48 hours. Homes") == []
    assert len(drift(guides, lambda p: "148 hours, 48,000")) == 3
    print("i18n_check self-test passed")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
    elif "--sheet" in sys.argv:
        sheet()
    elif len(sys.argv) > 1:
        site = Path(sys.argv[1])
        bad = built(site)
        for p in drift(load("en"), lambda p: (site / p).read_text(encoding="utf-8")):
            print("::warning::Translations:", p)
        print("\n".join(bad) or "Translated pages: language, titles, search-engine rules and sitemap all right.")
        sys.exit(bool(bad))
    else:
        bad = [p for x in ("gu", "hi") for p in compare(load("en"), load(x), x)]
        print("\n".join(bad) or "Translations: Gujarati and Hindi match the English line for line.")
        if bad:
            print("\nFix the lines named above in _data/i18n/, or ask Claude: \"i18n_check.py failed in the deploy with this: <paste it>\".")
        sys.exit(bool(bad))
