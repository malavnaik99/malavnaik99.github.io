#!/usr/bin/env python3
"""Checks the theme colours in assets/site.css can't drift apart (runs in every deploy, .github/workflows/static.yml).

Every dark-theme rule is written twice in site.css: once for visitors who chose a theme (`:root[data-theme="dark"] ...`)
and once for browsers without JavaScript (`:root:not([data-theme]) ...`, inside a prefers-color-scheme media query).
CSS can't share one copy between the two, so this script checks every pair is identical. It also checks the phone
browser bar colours in _layouts/default.html (meta theme-color) match the page background (--bg) of each theme.

Usage: python3 scripts/check_tokens.py            (exit 1 with a plain-English message if something drifted)
       python3 scripts/check_tokens.py --self-test
"""
import glob
import re
import sys

DARK, NOJS = ':root[data-theme="dark"]', ':root:not([data-theme])'


def rules(css):
    """Innermost rules as (selector, body), comments removed, whitespace collapsed."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    norm = lambda t: " ".join(t.split())
    return [(norm(m[1]).split("{")[-1].strip(), norm(m[2])) for m in re.finditer(r"([^{}]*)\{([^{}]*)\}", css)]


def problems(css, layout):
    out, have = [], {}
    for sel, body in rules(css):
        for one in sel.split(","):
            have.setdefault(one.strip(), body)
    for sel, body in rules(css):
        for one in (s.strip() for s in sel.split(",")):
            if not one.startswith(DARK):
                continue
            twin = NOJS + one[len(DARK):]
            if twin not in have:
                out.append(f"'{one}' has no copy for browsers without JavaScript. Add '{twin} {{ {body} }}' inside the "
                           "@media (prefers-color-scheme: dark) block next to it.")
            elif have[twin] != body:
                out.append(f"The two copies of the dark colours for '{one[len(DARK):].strip() or ':root'}' differ. "
                           f"Make '{twin}' say exactly the same as '{one}'.")
    bg = {}
    for sel, body in rules(css):
        m = re.search(r"--bg:\s*(#[0-9A-Fa-f]{3,8})", body)
        if m and sel in (":root", DARK):
            bg["light" if sel == ":root" else "dark"] = m[1].upper()
    meta = re.search(r'<meta name="theme-color"[^>]*data-light="([^"]+)" data-dark="([^"]+)"', layout)
    if not meta:
        out.append("The theme-color tag (phone browser bar colour) is missing from _layouts/default.html.")
    else:
        for theme, val in zip(("light", "dark"), meta.groups()):
            if val.upper() != bg.get(theme):
                out.append(f"The {theme} phone browser bar colour in _layouts/default.html ({val}) isn't the {theme} page "
                           f"background in assets/site.css ({bg.get(theme)}). Change data-{theme} (and content=) to match.")
    return out


def self_test():
    good = (':root { --bg: #FFF; } :root[data-theme="dark"] { --bg: #000; } '
            '@media (prefers-color-scheme: dark) { :root:not([data-theme]) { --bg: #000; } }')
    meta = '<meta name="theme-color" content="#FFF" data-light="#FFF" data-dark="#000">'
    assert problems(good, meta) == [], problems(good, meta)
    assert len(problems(good.replace("{ --bg: #000; } }", "{ --bg: #111; } }"), meta)) == 1  # copies differ
    assert len(problems(good, meta.replace('data-dark="#000"', 'data-dark="#222"'))) == 1    # bar colour wrong
    assert len(problems(good + ' :root[data-theme="dark"] .x { color: red; }', meta)) == 1   # copy missing
    print("check_tokens self-test passed")


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        self_test()
        sys.exit(0)
    found = problems("\n".join(open(f, encoding="utf-8").read() for f in ["assets/site.css"] + sorted(set(glob.glob("assets/*.css")) - {"assets/site.css"})), open("_layouts/default.html", encoding="utf-8").read())
    for p in found:
        print("THEME COLOURS:", p)
    if found:
        print("\nWhy this matters: some visitors would see the wrong colours. See MAINTENANCE.md, 'Theme colours'.")
        sys.exit(1)
    print("Theme colours: both dark copies match, phone bar colours match.")
