"""Makes a small WebP copy of every JPEG photo used inside a blog post (_posts/*.md), next to the original:
images/x.jpg -> images/x.webp, at most 480 px wide (posts show it about 200 px wide, sharp screens need double).

_layouts/post.html shows the .webp in the page; the original .jpg stays as the post's share picture (front matter
`image:`), because some apps don't show WebP previews. The deploy runs this before building, so a new post's photo
always gets its copy. A copy is only remade when its photo is newer.

    python3 scripts/make_webp.py          # make missing or outdated copies
    python3 scripts/make_webp.py --test   # also check every post photo has a smaller copy
Needs: pip install pillow
"""
import pathlib, re, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_W, QUALITIES = 480, (72, 64, 56)  # the first quality whose copy is smaller wins


def photos():
    seen = set()
    for md in sorted((ROOT / "_posts").glob("*.md")):
        for path in re.findall(r"\]\((/images/[^)\s]+\.jpe?g)\)", md.read_text(encoding="utf-8")):
            if path not in seen:
                seen.add(path)
                yield ROOT / path.lstrip("/")


def main():
    made = 0
    for jpg in photos():
        webp = jpg.with_suffix(".webp")
        if webp.exists() and webp.stat().st_mtime >= jpg.stat().st_mtime:
            continue
        with Image.open(jpg) as im:
            im = im.convert("RGB")
            if im.width > MAX_W:
                im = im.resize((MAX_W, round(im.height * MAX_W / im.width)), Image.LANCZOS)
            for q in QUALITIES:  # an already heavily compressed photo needs a lower setting to come out smaller
                im.save(webp, "WEBP", quality=q, method=6)
                if webp.stat().st_size < jpg.stat().st_size:
                    break
        made += 1
    print(f"Post photos: {made} WebP copies made.")
    if "--test" in sys.argv:
        before = after = 0
        for jpg in photos():
            webp = jpg.with_suffix(".webp")
            assert webp.exists(), f"{webp.name} is missing"
            assert webp.stat().st_size < jpg.stat().st_size, f"{webp.name} is not smaller than its photo"
            before += jpg.stat().st_size
            after += webp.stat().st_size
        # post.html swaps every '.jpg" alt="' in a post for .webp, so a post may only show JPEGs from /images/ (which get copies)
        for md in (ROOT / "_posts").glob("*.md"):
            other = [u for u in re.findall(r'(?:\]\(|src=")([^)"\s]+\.jpe?g)', md.read_text(encoding="utf-8")) if not u.startswith("/images/")]
            assert not other, f"{md.name} shows a JPEG from outside /images/ ({other[0]}): it would get no WebP copy"
        print(f"Post photos self-test passed: every photo has a smaller copy ({before // 1024} KB -> {after // 1024} KB).")


if __name__ == "__main__":
    main()
