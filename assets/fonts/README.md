# Fonts (served from this site, not from Google)

| File | Font | Version | Licence |
|---|---|---|---|
| `inter-latin-wght-normal.woff2` | Inter (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `inter-OFL.txt` |
| `inter-tight-latin-wght-normal.woff2` | Inter Tight (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `inter-tight-OFL.txt` |
| `jetbrains-mono-latin-wght-normal.woff2` | JetBrains Mono (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `jetbrains-mono-OFL.txt` |
| `source-serif-4-latin-600.woff2` | Source Serif 4 (weight 600 only, Latin) | 5.3.2 | SIL Open Font License 1.1, `source-serif-4-OFL.txt` |
| `instrument-serif-latin-400-normal.woff2`, `instrument-serif-latin-400-italic.woff2` | Instrument Serif (400 and italic, Latin) | 5.3.1 | SIL Open Font License 1.1, `instrument-serif-OFL.txt` |
| `newsreader-latin-400-500.woff2` | Newsreader (weights 400–500, optical size 36, Latin) | 5.3.1 | SIL Open Font License 1.1, `newsreader-OFL.txt` |
| `noto-sans-gujarati-wght-normal.woff2` | Noto Sans Gujarati (variable, Gujarati letters only) | 5.3.1 | SIL Open Font License 1.1, `noto-sans-gujarati-OFL.txt` |

Copied unchanged from the npm packages `@fontsource-variable/inter`, `@fontsource-variable/inter-tight` and
`@fontsource-variable/jetbrains-mono` (version 5.3.0). Declared in `assets/site.css` (`font-display: swap`; not preloaded,
which tested slower on phones). Self-hosted so pages load faster and visitors' browsers never contact Google for fonts.

Noto Sans Gujarati is copied unchanged from `@fontsource-variable/noto-sans-gujarati` 5.3.1 (the file
`noto-sans-gujarati-gujarati-wght-normal.woff2`, renamed). It is only used on Google Translate's Gujarati copy of a page
(`html.translated-ltr`), and only for Gujarati letters, so English pages never download it (112 KB).

Source Serif 4 is made from `@fontsource-variable/source-serif-4` 5.3.2 (`source-serif-4-latin-wght-normal.woff2`), fixed at
weight 600 and cut down to Latin letters and common punctuation with fontTools (16 KB instead of 51 KB):
`python3 -m fontTools.varLib.instancer <file> wght=600 -o ss600.ttf` then
`pyftsubset ss600.ttf --unicodes="U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201D,U+2026,U+2192,U+20AC,U+00D7" --layout-features='kern,liga' --flavor=woff2`.
It is only used for the headings of the India–EU trade pages (`.tr-page` in `site.css`), so other pages never download it.

Instrument Serif (home page headings, `body.hm-page`) comes from `@fontsource/instrument-serif`
(`instrument-serif-latin-400-normal.woff2` and `-italic`), cut down with the same `pyftsubset` command as Source Serif 4
(also keeping ≈ • ✓ ←). Newsreader (India–EU trade headings, `body.tr-page`) comes from `@fontsource-variable/newsreader`
5.3.1 (`newsreader-latin-opsz-normal.woff2`, 132 KB), fixed with
`python3 -m fontTools.varLib.instancer <file> wght=400:500 opsz=36 -o nr.ttf`, then subset the same way (32 KB).
Each is only downloaded by the pages that use it.
