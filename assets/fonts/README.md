# Fonts (served from this site, not from Google)

| File | Font | Version | Licence |
|---|---|---|---|
| `inter-latin-wght-normal.woff2` | Inter (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `inter-OFL.txt` |
| `inter-tight-latin-wght-normal.woff2` | Inter Tight (variable, Latin; since Jan 2027 only used by `scripts/make_og_images.py` for share pictures, not by any page) | 5.3.0 | SIL Open Font License 1.1, `inter-tight-OFL.txt` |
| `jetbrains-mono-latin-wght-normal.woff2` | JetBrains Mono (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `jetbrains-mono-OFL.txt` |
| `instrument-serif-latin-400-normal.woff2`, `instrument-serif-latin-400-italic.woff2` | Instrument Serif (400 and italic, Latin) | 5.3.1 | SIL Open Font License 1.1, `instrument-serif-OFL.txt` |
| `noto-sans-gujarati-wght-normal.woff2` | Noto Sans Gujarati (variable, Gujarati letters only) | 5.3.1 | SIL Open Font License 1.1, `noto-sans-gujarati-OFL.txt` |

Copied unchanged from the npm packages `@fontsource-variable/inter`, `@fontsource-variable/inter-tight` and
`@fontsource-variable/jetbrains-mono` (version 5.3.0). Declared in `assets/site.css` (`font-display: swap`; not preloaded,
which tested slower on phones). Self-hosted so pages load faster and visitors' browsers never contact Google for fonts.

`noto-sans-devanagari-wght-normal.woff2` is the same for Hindi, from `@fontsource-variable/noto-sans-devanagari` 5.3.2, licence in `noto-sans-devanagari-OFL.txt`; only pages in Hindi download it.

Both Noto files were cut to weights 400–600 with fontTools (`fonttools varLib.instancer <file> wght=400:600`), which made them a third to a half smaller.
Apple and Windows devices use their own Gujarati and Hindi fonts and download neither.

Noto Sans Gujarati comes from `@fontsource-variable/noto-sans-gujarati` 5.3.1 (the file
`noto-sans-gujarati-gujarati-wght-normal.woff2`, renamed). It is only used on the Gujarati pages (/gu/) and Google Translate's copy of a page
(`html.translated-ltr`), and only for Gujarati letters, so English pages never download it.

Instrument Serif (every h1–h3 on the site) comes from `@fontsource/instrument-serif`
(`instrument-serif-latin-400-normal.woff2` and `-italic`), cut down to Latin letters with
`pyftsubset <file> --unicodes="U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201D,U+2026,U+2190,U+2192,U+2248,U+20AC,U+00D7,U+2022,U+2713" --layout-features='kern,liga' --flavor=woff2`. Newsreader was used by the India–EU trade pages from Dec 2026 until the Jan 2027 unification, when every page moved to Instrument Serif headings.

