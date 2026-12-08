# Fonts (served from this site, not from Google)

| File | Font | Version | Licence |
|---|---|---|---|
| `inter-latin-wght-normal.woff2` | Inter (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `inter-OFL.txt` |
| `inter-tight-latin-wght-normal.woff2` | Inter Tight (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `inter-tight-OFL.txt` |
| `jetbrains-mono-latin-wght-normal.woff2` | JetBrains Mono (variable, Latin) | 5.3.0 | SIL Open Font License 1.1, `jetbrains-mono-OFL.txt` |
| `noto-sans-gujarati-wght-normal.woff2` | Noto Sans Gujarati (variable, Gujarati letters only) | 5.3.1 | SIL Open Font License 1.1, `noto-sans-gujarati-OFL.txt` |

Copied unchanged from the npm packages `@fontsource-variable/inter`, `@fontsource-variable/inter-tight` and
`@fontsource-variable/jetbrains-mono` (version 5.3.0). Declared in `assets/site.css` (`font-display: swap`; not preloaded,
which tested slower on phones). Self-hosted so pages load faster and visitors' browsers never contact Google for fonts.

Noto Sans Gujarati is copied unchanged from `@fontsource-variable/noto-sans-gujarati` 5.3.1 (the file
`noto-sans-gujarati-gujarati-wght-normal.woff2`, renamed). It is only used on Google Translate's Gujarati copy of a page
(`html.translated-ltr`), and only for Gujarati letters, so English pages never download it (112 KB).
