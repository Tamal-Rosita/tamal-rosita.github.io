# 09 — Maintenance Guide (living document)

> **Status: DRAFT written at planning time.** Sections marked **(planned)** describe the target state after the redesign ships; TR-I5 verifies each against the real code and removes the markers. Anyone who changes how something works must update the matching section in the same PR.

## 1. Mental model (30 seconds)

- Static Jekyll site on GitHub Pages. Content = data files + Markdown. No build step for the site.
- The page is **DOM-first**; effects are layered on by tier: `0` baseline → `1` lite → `2` WebGL → `3` ultra. Anything fancy must have a lower-tier equivalent.
- Look & feel = **tokens** (`assets/css/tokens.css`) + **themes** (`night`, `dmg`, `day`). Change colours/spacing there, never in components.
- Pixel unit = `--tr-px` (4/3/2 px). Sprites scale by integers.

## 2. Where things live **(planned)**

| I want to… | Edit |
|---|---|
| Change a colour / font size / spacing | `assets/css/tokens.css` (+ `themes/*.css` for per-theme values) |
| Add/rename a UI string | `_data/i18n/en.yml` **and** `es.yml` (run `npm run check:i18n`) |
| Add a game | see §3 |
| Post news | `_data/news.yml` (see §4) |
| Change team members | `_data/team.yml` |
| Change social links | `_data/socials.yml` |
| Change jam timeline | `_data/jams.yml` |
| Change console page specs | `_data/console.yml` |
| Add a trophy | `_data/trophies.yml` + icon in `assets/img/ui/trophies/` + strings `trophy.*` |
| Add/modify a shader or scene | `assets/js/fx/` (see §6) |
| Add a CSS/JS file to every page | `_data/assets.yml` (order matters) |
| Change site metadata, plugins, excludes | `_config.yml` |
| Update source art | `_source/` → re-export with `npm run assets` |

## 3. Add a game **(planned)**

1. Put the cover master in `_source/covers/<slug>.png` (any size, ideally ≥ 320×288).
2. Add the entry to `tools/assets.manifest.json` (or run `npm run assets -- --cover <slug>`), producing `assets/img/covers/<slug>.webp` (1×/2×).
3. Create `_projects/<slug>.md` (English) and `_projects/es-<slug>.md` (Spanish) — **same `ref:`**, different `lang:` and `permalink:`. Front-matter schema: TR-D1 (`issues/WS-D-games.md`).
4. Optional: screenshots in `assets/img/screenshots/<slug>/`, `featured: true` + `order:` to show in the home carousel, `jam:` to appear in the timeline.
5. `npm run check:games` → fixes missing fields/pairs. Preview locally. Generate its OG card: `npm run og`.

## 4. Post news **(planned)**

Append to `_data/news.yml` (newest first): `id`, `date` (YYYY-MM-DD), `tag` (`release|devlog|console|jam|event`), `title`/`text` per language, optional `link`. The home strip shows the 3 newest, `/news/` shows all, `/feed.xml` is generated. Items newer than a visitor's last visit show a `NEW` badge.

## 5. Themes & tokens **(planned)**

- Semantic tokens (`--tr-bg`, `--tr-surface`, `--tr-text`, `--tr-accent`…) are what components use. Themes override *only* these.
- Adding a theme: create `assets/css/themes/<name>.css` (copy `dmg.css`), add `<name>` to `settings.js` allowed list, `options.theme.<name>` strings, a palette PNG in `tools/palettes/`, and verify contrast with `npm run contrast`.
- Shaders read theme colours from CSS custom properties via `fx/util/palette.js`; no colours are hard-coded in GLSL.

## 6. Working on effects (WebGL) **(planned)**

- Test every change at `?fx=0`, `?fx=1`, `?fx=2`, `?fx=3`; add `?debug=fx` for FPS/tier/draw-call overlay.
- Never import three.js outside `assets/js/fx/**`. Never block first paint on FX code.
- Upgrading three.js: follow `assets/vendor/three/VERSION.md` (download, checksum, run the visual test matrix, check shader compile warnings, update the size gate).
- Perf rules: render at low internal resolution, ≤ 30 draw calls, no per-frame allocations, dispose geometries/materials/textures on teardown (`renderer.info` must not grow across navigations).
- A new effect needs: Tier-1 equivalent, reduced-motion variant, Options integration if user-adjustable, an entry in `03-art-direction.md §7`.

## 7. Assets **(planned)**

- Masters live in `_source/` (never published). Exports go to `assets/img|video|fonts` via `tools/optimize-images.mjs` driven by `tools/assets.manifest.json`.
- Budgets: any file in `assets/` ≤ 250 KB (allowlist in `tools/check-assets.mjs`); hero ≤ 80 KB.
- Pixel art: lossless, integer-scaled, palette from `tools/palettes/`; painterly art: WebP q80.
- Credits for third-party assets: `assets/CREDITS.md`.

## 8. Release checklist **(planned)**

```
[ ] npm run build:site && npm run lint:links && npm run check:assets && npm run check:i18n && npm run check:games
[ ] npm run test:a11y && npm run test:lh && npm run test:visual   (thresholds in 08-qa-a11y-perf.md)
[ ] Manual: keyboard-only, ?fx=0 / no-JS, reduced motion, EN+ES, three themes, one low-end phone
[ ] docs/redesign/placeholders.md empty or waived
[ ] CHANGELOG entry (below) + tag
[ ] Push to main → GitHub Pages deploys; smoke-test https://tamalrosita.com in a private window
```

Rollback: `git revert <merge-commit>` on `main` and push; Pages redeploys in ~1 min.

## 9. Troubleshooting **(planned)**

| Symptom | Likely cause / fix |
|---|---|
| Page flashes light then dark | pre-paint script (`head-boot.html`) broken or moved after CSS; check it is inline and first. |
| Canvas blank, no errors | context lost or shader compile warning; open `?debug=fx`; check `tr:fxfail` event reason. |
| Fans spin on laptop | governor disabled by user override (`?fx=3`) or `rAF` not paused when hidden; verify `visibilitychange` handler. |
| Pixel art blurry | image missing `.tr-pixel` class, non-integer scale, or `image-rendering` overridden; check `--tr-px`. |
| Spanish page links to English page | missing/mismatched `ref:` between `*.md` pair; run `npm run check:games`. |
| Fonts show fallback | woff2 path/MIME; check Network tab; `font-display: swap` means brief fallback is normal. |
| Site works locally, 404s on Pages | file in an excluded dir (`_source/`, `tools/`, `docs/`) or a case-sensitivity mismatch (Pages is case-sensitive). |
| GitHub Pages build fails | plugin not in the `github-pages` whitelist, or Liquid syntax error; check the Actions/Pages build log. |

## 10. Changelog

| Version | Date | Summary |
|---|---|---|
| (planned) v2.0.0 | – | Redesign: Night Arcade identity, tiered WebGL, Game Select, Console page, i18n pairing, engagement systems |
| v1.x | ≤ 2026-12-09 | Jekyll site with room/lamps metaphor (see git history) |
