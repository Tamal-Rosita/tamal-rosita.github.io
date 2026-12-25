# 09 — Maintenance Guide

> **Maintainer reference for v2.0.0 (`Night Arcade / Tamal Station`).** Updated in Wave 3 (`TR-I5`) to match the implemented `redesign` codebase. Anyone changing architecture, data schemas, or tooling should update the matching section in the same PR.

## 1. Mental model (30 seconds)

- Static Jekyll site on GitHub Pages. Content = data files + Markdown. No build step for the live site.
- The page is **DOM-first**; effects are layered progressively by tier: `0` baseline → `1` Canvas-2D/CSS lite → `2` WebGL2 (`three.js`) → `3` WebGL2 + bloom + 2× scale. Every fancy feature has a lower-tier equivalent.
- Look & feel = **tokens** (`assets/css/tokens.css`) + **themes** (`night`, `dmg`, `day`). Change colours/spacing there, never inline inside components.
- Pixel unit = `--tr-px` (`4`/`3`/`2` px). Pixel sprites scale by integers with `.tr-pixel`.

## 2. Where things live

| I want to… | Edit |
|---|---|
| Change a colour / font size / spacing | `assets/css/tokens.css` (+ `assets/css/themes/*.css` for per-theme overrides) |
| Add/rename a UI string | `_data/i18n/en.yml` **and** `_data/i18n/es.yml` (verify via `node tools/check-i18n.mjs`) |
| Add a game | see §3 |
| Post news | `_data/news.yml` (see §4) |
| Change team members | `_data/team.yml` |
| Change social links | `_data/socials.yml` |
| Change jam timeline | `_data/jams.yml` |
| Change console page specs | `_data/console.yml` |
| Add a trophy | `_data/trophies.yml` + icon in `assets/img/ui/trophies/` + `trophy.*` copy |
| Add/modify a shader or scene | `assets/js/fx/` (see §6) |
| Add a CSS file or preloaded font | `_data/assets.yml` (order matters) |
| Change analytics ID or Jekyll config | `_config.yml` (`google_analytics` read via `<meta name="tr-ga-id">`, consent-gated by `assets/js/core/analytics.js`) |
| Update source art | `_source/` → re-export with `node tools/optimize-images.mjs` |

## 3. Add a game

1. Put the cover master in `_source/covers/<slug>.png` (ideally ≥ 320×288, 10:9 friendly).
2. Add the entry to `tools/assets.manifest.json` / `tools/covers-map.json` and export `assets/img/covers/<slug>.webp` + `<slug>-160.webp`.
3. Create `_projects/<slug>.md` (English) and `_projects/es-<slug>.md` (Spanish) using `layout: game`, identical `ref: <slug>`, distinct `lang:` (`en`/`es`) and `permalink:`.
4. Optional: `featured: true` + `order:` for the home carousel; `jam:` for the timeline; screenshots in `assets/img/screenshots/<slug>/`.
5. Validate & generate Open Graph cards:
   ```bash
   node tools/validate-games.mjs
   node tools/make-og.mjs --write-frontmatter
   ```

## 4. Post news

Append to `_data/news.yml` with `id`, `date` (`YYYY-MM-DD`), `tag` (`release|devlog|console|jam|event`), `title.{en,es}`, `text.{en,es}`, and optional `link.{en,es}`. The home strip renders the 3 newest items, `/news/` renders all, `/feed.xml` emits Atom 1.0 XML, and `assets/js/ui/welcome-back.js` reveals `NEW` badges for entries newer than a returning visitor's previous session.

## 5. Themes & tokens

- Semantic tokens (`--tr-bg`, `--tr-surface`, `--tr-text`, `--tr-accent`, etc.) drive all components. Themes override only semantic variables.
- Adding a theme: create `assets/css/themes/<name>.css`, add `<name>` to `VALID_THEMES` in `assets/js/core/settings.js`, add `options.theme_<name>` copy, add a palette PNG in `tools/palettes/`, and verify WCAG contrast via `node tools/contrast.mjs`.
- Shaders read theme colours from CSS custom properties via `assets/js/fx/util/palette.js`; zero theme hex literals are hard-coded in GLSL.

## 6. Working on effects (WebGL)

- Test every change at `?fx=0`, `?fx=1`, `?fx=2`, and `?fx=3`; append `?debug=fx` for live FPS/EMA, internal resolution, draw-call, geometry, and texture counts (`window.TR.fx` enabled only in debug mode).
- Never import `three.js` outside `assets/js/fx/**`. FX loads strictly after `load` + `requestIdleCallback`.
- Upgrading `three.js`: follow `assets/vendor/three/VERSION.md` (pin locally, verify combined gzip ≤ 200 KB, update SHA-256 checksums, re-run `node tools/test-fx.mjs` and Playwright checks).
- Shared canvas note: `#games` uses `background: transparent` when `html.is-carousel-fx-ready` is set so `.tr-fx-canvas` (`z-index: 0`) stays visible; `crt.glsl.js` preserves alpha outside rendered regions. Sub-page dither canvas (`.tr-fx-canvas--bg`) applies subtle theme-tuned opacity (`0.42` night, `0.14` dmg/day) so unboxed body text stays legible.
- Optional tree-shaken bundle (`TR-E10`): deferred P2 (`esbuild` not yet installed in `tools/`). Current unbundled vendored `three.js` is `190.4 KB gz` (under the `200 KB gz` cap).

## 7. Assets

- Masters stay in `_source/` (excluded from `_site/`). Optimized outputs live in `assets/img/`, `assets/video/`, `assets/fonts/`, and `assets/downloads/`.
- Ceilings enforced by `tools/check-assets.mjs`: default ≤ 250 KB, `assets/video/*` ≤ 600 KB, `assets/downloads/tamal-rosita-press-kit.zip` ≤ 5 MB, vendored `three.js` ≤ 200 KB gz, zero `.kra`/`.psd`/`.aseprite` anywhere in `assets/`.
- Third-party attributions: `assets/CREDITS.md` and `assets/vendor/three/LICENSE`.

## 8. Release checklist

```bash
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/tr-verify-site
node tools/test-core.mjs && node tools/test-fx.mjs && node tools/test-sfx.mjs && \
  node tools/test-trophies.mjs && node tools/test-gamepad.mjs && \
  node tools/test-tamal-catch.mjs && node tools/test-wave3.mjs
node tools/contrast.mjs && node tools/optimize-images.mjs --check && \
  node tools/check-i18n.mjs && node tools/validate-games.mjs && \
  node tools/backlog-stats.mjs && \
  node tools/check-assets.mjs --site-dir /tmp/tr-verify-site && \
  node tools/check-links.mjs --dir /tmp/tr-verify-site
node tools/test-a11y.mjs --dir /tmp/tr-verify-site
node tools/test-lh.mjs --dir /tmp/tr-verify-site --runs 3 --form-factor both
```

Rollback on `main`: `git revert -m 1 <merge-commit-sha>` (or `git revert <sha>` if fast-forward/squash) and `git push origin main` — GitHub Pages rebuilds in ~1–2 min.

## 9. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Page flashes light then dark | Pre-paint `head-boot.html` moved after CSS or modified; keep it inline and first in `<head>`. |
| Canvas blank or missing | Check `?debug=fx` for `tr:fxfail` reason; verify parent sections aren't painting opaque backgrounds over `z-index: 0`. |
| Sub-page dither occludes text | Adjust `.tr-fx-canvas--bg` opacity in `assets/css/fx.css`. |
| Spanish page links to wrong EN page | Missing/mismatched `ref:` between `*.md` files; run `node tools/check-i18n.mjs` and `node tools/validate-games.mjs`. |
| Pixel art blurry | Missing `.tr-pixel` class or non-integer scaling; check `--tr-px`. |
| Analytics not firing | Expected until visitor clicks Accept on the consent banner (`tr.consent.v1 = 'granted'`). Check Options → "What's stored". |
| GitHub Pages build fails | Plugin not in `github-pages` whitelist or Liquid error; inspect the Pages deployment log. |

## 10. Changelog

| Version | Date | Summary |
|---|---|---|
| v2.0.0 (cutover-ready on `redesign`) | 2026-12-24 | Full Night Arcade / Tamal Station redesign: 3 themes, tiered WebGL2 (`three@0.187.0` + CRT + 3D carousel + Bayer dither + Tier 3 bloom + transition overlay), Game Select, Console page, Press Kit, 31 EN/ES OG cards, consent-gated GA4, 8 trophies, Tamal Catch, Konami/`?` cheats, welcome-back badges, legacy v1 cleanup, full QA harness. |
| v1.x | ≤ 2026-12-09 | Legacy Jekyll site with room/lamps metaphor (see git history) |
