"""Make the share-preview images (what LinkedIn, X and messaging apps show when someone shares a link).

One 1200x630 PNG per project, read from each _projects/*.md file (icon, title, tagline, first fixed number), plus the
Work, Labs and Dublin Bikes pages (listed in PAGES below). Saved to images/og/<name>.png; each page's `image:` front matter
line points at its file. /rent/ keeps its own image (images/rent/og.png). Commit the PNGs after running.

Run:   python3 scripts/make_og_images.py
Needs: pip install pillow cairosvg pyyaml   (cairosvg draws the SVG icons; on a Mac it also needs `brew install cairo`)
After adding a project: run it, then add the `image:` line it prints to that project's file.
"""
import datetime, io, json, re, sys
from pathlib import Path

import cairosvg
import yaml
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "images/og"
W, H, M = 1200, 630, 80          # size, and the margin kept clear (LinkedIn and messaging apps crop the edges)
BG, TEXT, SUB, MUTED, EM, ACCENT, LINE = "#073B2E", "#EEF3EE", "#C9D6CE", "#A3B5AA", "#6FD6A9", "#6FD6A9", "#2A5A4B"   # the site's forest band (--band-* in assets/site.css)
HEAD = ROOT / "assets/fonts/inter-tight-latin-wght-normal.woff2"   # the site's own fonts
BODY = ROOT / "assets/fonts/inter-latin-wght-normal.woff2"

# Pages that aren't projects. Every number here must already be on that page.
PAGES = {
    "work": {"title": "Projects, with the numbers to back them",
             "tagline": "Each case study shows the problem, the approach, <em>the measured result</em>, the stack and the code.",
             "stat": None, "icons": "all"},   # the stat (number of projects) is counted below
    "labs": {"title": "Labs: three questions you can test yourself",
             "tagline": "Working demos on real results from my projects, <em>in your browser</em>.",
             "stat": {"value": "3", "label": "demos that run in your browser"},
             "icons": ["moderation-classifier", "ask-the-dsa", "dublin-bikes-pipeline"]},
    "ireland-guides": {"title": "Ireland Guides",
                       "tagline": "Rent, housing, parking, bikes and your first month, <em>from official and open data</em>.",
                       "stat": False, "icons": ["irish-rents", "dublin-bikes-pipeline"]},
    "dublin-bikes": {"title": "Dublin Bikes statistics",
                     "tagline": "Busiest stations, peak hours and <em>the rain effect</em>, updated monthly from open data.",
                     "stat": {"value": "15 min", "label": "between snapshots of every station"},
                     "icons": ["dublin-bikes-pipeline"]},
    "employment-permits": {"title": "Employment permits in Ireland",
                           "tagline": "Every year since 2011, and <em>employers since 2020</em>.",
                           "stat": False, "icons": ["permits-2025"]},
    # Guides whose numbers refresh by themselves: no number in the picture (stat False), so it never goes out of date.
    # The key is the file name; the page's address is in its `image:` line.
    "rent-tax-credit": {"title": "Rent Tax Credit 2027: what it's worth in your county",
                        "tagline": "A calculator, every county's rent, and <em>how to claim it</em> in myAccount.",
                        "stat": False, "icons": ["irish-rents"]},
    "rent-vs-minimum-wage": {"title": "How many hours on minimum wage pay the rent?",
                             "tagline": "Every county, at the 2027 minimum wage, <em>before tax</em>.",
                             "stat": False, "icons": ["irish-rents"]},
    "dublin-bikes-before-it-ends": {"title": "Dublin Bikes before it ends",
                                    "tagline": "What the data says about <em>115 stations</em>.",
                                    "stat": False, "icons": ["dublin-bikes-pipeline"]},
    "first-30-days": {"title": "Your first 30 days in Ireland",
                      "tagline": "A checklist by stamp, <em>each step with its official page</em>.",
                      "stat": False, "icons": []},
    "rent-tool-that-updates-itself": {"title": "A rent tool that updates itself",
                                      "tagline": "Weekly official data, <em>checked before it goes live</em>.",
                                      "stat": False, "icons": ["irish-rents"]},
}


def font(path, size, weight):
    f = ImageFont.truetype(str(path), size)
    f.set_variation_by_axes([weight])
    return f


def front_matter(path):
    return yaml.safe_load(path.read_text(encoding="utf-8").split("---")[1])


def icon(slug, size):
    raster = ROOT / f"images/icons/{slug}.png"   # official app icons (the games) are PNGs; the rest are drawn SVGs
    if raster.exists():
        return Image.open(raster).convert("RGBA").resize((size, size), Image.LANCZOS)
    png = cairosvg.svg2png(url=str(ROOT / f"images/icons/{slug}.svg"), output_width=size, output_height=size)
    return Image.open(io.BytesIO(png)).convert("RGBA")


def wrap(draw, words, f, width, max_lines):
    """Word-wrap a list of words (see styled); a last line that doesn't fit is cut with an ellipsis."""
    text = lambda ws: " ".join("".join(t for t, _ in w) for w in ws)
    lines, line = [], []
    for word in words:
        if line and draw.textlength(text(line + [word]), font=f) > width:
            lines.append(line); line = []
        line.append(word)
    lines.append(line)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        lines[-1] = lines[-1][:-1] + [[("…", lines[-1][-1][-1][1])]]
    return lines


def styled(text, base, em):
    """'plain <em>coloured</em>, plain' -> words, each a list of (text, colour) pieces, so 'coloured</em>,' stays one word."""
    words, word, colour = [], [], base
    for piece in re.split(r"(</?em>| )", text):
        if piece == "<em>": colour = em
        elif piece == "</em>": colour = base
        elif piece == " ":
            if word: words.append(word); word = []
        elif piece: word.append((piece, colour))
    return words + ([word] if word else [])


def draw_line(d, x, y, line, f, anchor="la"):
    """Draw one wrapped line word by word, each piece in its own colour."""
    if anchor == "ra":  # right-aligned: start where the whole line ends up
        x -= d.textlength(" ".join("".join(t for t, _ in w) for w in line), font=f)
    for word in line:
        for t, colour in word:
            d.text((x, y), t, font=f, fill=colour); x += d.textlength(t, font=f)
        x += d.textlength(" ", font=f)


def card(name, title, tagline, stat, icons, identity):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    for x in range(0, W, 24):                      # faint dot grid, as in the Work page's icon box
        for y in range(0, H, 24):
            d.point((x, y), fill="#0D4838")
    # Icons, top left
    size = 96 if len(icons) == 1 else 72 if len(icons) <= 4 else 60 if len(icons) <= 8 else 48
    for i, slug in enumerate(icons):
        ic = icon(slug, size)
        img.paste(ic, (M + i * (size + 14), M), ic)
    # Headline number, top right
    if stat:
        fv, fl = font(HEAD, 76, 700), font(BODY, 24, 400)
        d.text((W - M, M - 8), stat["value"], font=fv, fill=TEXT, anchor="ra")
        for j, ln in enumerate(wrap(d, styled(stat["label"], MUTED, MUTED), fl, 360, 2)):
            draw_line(d, W - M, M + 84 + j * 32, ln, fl, anchor="ra")
    # Title and tagline
    y = M + 160
    ft = font(HEAD, 60, 700)
    for ln in wrap(d, styled(title, TEXT, TEXT), ft, W - 2 * M, 2):
        draw_line(d, M, y, ln, ft); y += 70
    y += 14
    fb = font(BODY, 32, 400)
    for ln in wrap(d, styled(tagline, SUB, EM), fb, W - 2 * M, 2):
        draw_line(d, M, y, ln, fb); y += 44
    # Footer: name and title, and the site
    d.line((M, H - M - 46, W - M, H - M - 46), fill=LINE, width=2)
    d.text((M, H - M), identity["title"], font=font(BODY, 24, 500), fill=SUB, anchor="ls")
    d.text((W - M, H - M), "malavnaik.com", font=font(HEAD, 26, 700), fill=ACCENT, anchor="rs")
    OUT.mkdir(exist_ok=True)
    path = OUT / f"{name}.png"
    img.quantize(colors=128, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)  # a 128-colour palette keeps files small
    alt = f"{re.sub(r'</?em>', '', title)}: {re.sub(r'</?em>', '', tagline).rstrip('.')}. By Malav Naik, malavnaik.com"
    return path, alt


def trade_images(identity):
    """India–EU trade guide: one overview image, and one per sector card that has a duty bar (trade-<direction>-<sector>.png).
    Every number comes from _data/india_eu_trade/*.json, so rerun this after editing them. The site's fonts have no arrow
    character, so the change is written as "0%, down from up to 12%"."""
    data = ROOT / "_data/india_eu_trade"
    status = json.loads((data / "status.json").read_text(encoding="utf-8"))
    sectors = json.loads((data / "sectors.json").read_text(encoding="utf-8"))
    ms = {m["id"]: m for m in status["milestones"]}
    signed, applies = ms["signed"], ms["applies"]
    assert signed["state"] == "done", "the overview image says 'Signed': update it if the deal's status changes"
    when = f"<em>Not yet in force</em> ({applies['expected']})." if applies["state"] != "done" else "<em>In force.</em>"
    day = datetime.date.fromisoformat(signed["date"])
    made = [("/india-eu-trade/",) + card("trade-overview", "India–EU Trade Deal: Simple Guide & Partner Finder",
                                         f"What changes for each sector, and where to find buyers and suppliers. {when}",
                                         {"value": "Signed", "label": f"{day.day} {day:%b %Y}, not yet in force" if applies["state"] != "done" else f"{day.day} {day:%b %Y}"}, [], identity)]
    into = {"in-eu": "going into the EU", "eu-in": "going into India"}
    for c in sectors["cards"]:
        r = next((r for r in c["rates"] if r.get("today_pct") is not None and r.get("after_pct") is not None), None)
        if not r or c["sector"] == "all":
            continue
        who = "Indian" if c["direction"] == "in-eu" else "EU"
        # Name the exact product the figure is for, and keep any limit on it ("97.5% of exports by value") in the words.
        what = c["title"] if r["label"] == "EU duty" else r["label"].removeprefix("EU duty on ")
        limit = f" ({r['duty_after'].split(' (')[1]}" if " (" in r["duty_after"] else ""
        full = r["full_from"]   # a final duty never goes out without when it's reached, and the year 1 duty where there is one
        first = f"{r['year1']} in year 1, then " if r.get("year1") else ""
        phase = f": {first}{r['duty_after'].split(' (')[0]} " + (f"between {full.replace(' to ', ' and ')}" if " to " in full else f"from {full}")
        made.append(("(share image only)",) + card(f"trade-{c['direction']}-{c['sector']}", f"{who} {what[0].lower() + what[1:]} {into[c['direction']]}",
                                                   f"India–EU trade deal{limit}{phase}. {when}",
                                                   {"value": r["duty_after"].split(" (")[0], "label": f"final duty, down from {r['duty_today']}"}, [], identity))
    return made


def main():
    identity = json.loads((ROOT / "identity/identity.json").read_text(encoding="utf-8"))
    assert identity["title"] == "Malav Naik | Data & GenAI Engineer | Dublin, Ireland", "title must match identity.json"
    made = []
    projects = sorted(ROOT.glob("_projects/*.md"), key=lambda p: front_matter(p).get("order", 99))  # the Work page's order
    words = styled("a <em>b</em>, c", "x", "y")  # self-check: punctuation after a highlight stays on its word
    assert words == [[("a", "x")], [("b", "y"), (",", "x")], [("c", "x")]], words
    for p in projects:
        fm, slug = front_matter(p), p.stem
        # Only a fixed number: numbers that update themselves (`from:` in _data/claims.yml) would make the picture go out of date.
        claims = yaml.safe_load((ROOT / "_data/claims.yml").read_text())["projects"][slug]["metrics"]
        stat = next(({"value": claims[s["claim"]]["value"], "label": s["label"]} for s in fm.get("stats") or [] if claims[s["claim"]].get("value")), None)
        made.append((f"/projects/{slug}/",) + card(slug, fm["title"], fm.get("tagline") or fm["oneline"], stat, [slug], identity))
    for name, pg in PAGES.items():
        icons = [p.stem for p in projects] if pg["icons"] == "all" else pg["icons"]
        stat = pg["stat"] if pg["stat"] is not None else {"value": str(len(projects)), "label": "projects, each with its own case study"}
        made.append((f"/{name}/",) + card(name, pg["title"], pg["tagline"], stat, icons, identity))
    made += trade_images(identity)
    for url, path, alt in made:
        with Image.open(path) as im:
            assert im.size == (W, H), path
        assert path.stat().st_size < 300_000, f"{path} is over 300 KB"
        print(f"{url}\n  image: {{ path: /{path.relative_to(ROOT)}, width: {W}, height: {H}, alt: {json.dumps(alt, ensure_ascii=False)} }}")
    print(f"\n{len(made)} images in {OUT.relative_to(ROOT)}/, all {W}x{H} and under 300 KB.")


if __name__ == "__main__":
    sys.exit(main())
