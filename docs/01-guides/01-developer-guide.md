# 01 — Developer & Maintainer Guide

> **Living handbook for `tamalrosita.com` (`v0.4.0`).** If you change data schemas, directory layout, or `tools/` scripts, update the matching section here in the same commit.

---

## 1. Quick Mental Model

- **Static Jekyll site on GitHub Pages:** Content lives in `_data/*.yml` and `_projects/*.md`. GitHub Pages builds and serves the site directly with zero external CI required.
- **DOM-first progressive enhancement (`Tier 0–3`):** Every page works completely without JavaScript (`Tier 0`), upgrades cleanly to 2D/CSS (`Tier 1`), and lazy-loads vendored `three.js` WebGL2 scenes after `load` + `requestIdleCallback` (`Tier 2` & `Tier 3`).
- **Design tokens & 3 themes:** Visual values live in `assets/css/tokens.css` and `assets/css/themes/{night,dmg,day}.css`. Components use semantic variables (`--tr-bg`, `--tr-surface`, `--tr-text`, `--tr-accent`), never hard-coded theme hexes.

---

## 2. Running Locally

### Option A — Native Ruby & Bundler (fastest)

```bash
# First-time setup
BUNDLE_PATH=vendor/bundle bundle install

# Start local dev server with live reload at http://127.0.0.1:4000
BUNDLE_PATH=vendor/bundle bundle exec jekyll serve --livereload
```

### Option B — Docker Compose

```bash
docker compose up
# Open http://localhost:4000 (use `docker compose up --build` if Dockerfile/Gemfile changed)
```

_(On Artix Linux / `runit`, check the daemon with `sudo sv status docker`.)_

---

## 3. Repository Layout & Where Things Live

```text
tamal-rosita.github.io/
├── _config.yml                # Site URL, GA4 ID, collections, build excludes
├── _data/                     # Structured content & i18n (YAML)
│   ├── i18n/{en,es}.yml       # All UI copy across 14 namespaces
│   ├── assets.yml             # Ordered CSS layers & preloaded WOFF2 fonts
│   ├── socials.yml            # Single source of truth for Discord, itch.io, Bluesky, IG, TikTok
│   ├── team.yml               # Core team cards (/about & Home collage)
│   ├── collaborations.yml     # Collaborating artists cards (/about)
│   ├── console.yml            # Tamal Station specs, video & YouTube Shorts (/console/)
│   ├── jams.yml               # Studio Journey game jam timeline (/about)
│   ├── news.yml               # Devlog entries (Home strip, /news/, /feed.xml)
│   └── trophies.yml           # 7 local browser trophies
├── _projects/                 # 30 game files (15 EN `<slug>.md` + 15 ES `es-<slug>.md`)
├── _layouts/                  # Page templates (base, home, library, game, console, about, news, press)
├── _includes/                 # Reusable UI components, head/SEO tags & Home sections
├── es/                        # Spanish top-level page mirrors (`/es/`, `/es/projects/`, etc.)
├── assets/                    # Public production assets shipped to `_site/assets/`
│   ├── css/                   # @layer stylesheets (reset, tokens, base, layout, components, themes, pages, fx)
│   ├── js/                    # ES modules (`core/`, `ui/`, `fx/`, `head-boot.js`)
│   ├── fonts/                 # Self-hosted subsetted WOFF2s (Jersey 15, Press Start 2P, Atkinson Hyperlegible)
│   ├── img/                   # Optimized WebP/AVIF/GIF/PNG/SVG images (`brand/`, `collabs/`, `console/`, `covers/`, `hero/`, `icons/`, `og/`, `screenshots/`, `team/`, `ui/`)
│   ├── video/                 # Optimized Batocera boot video (`.webm`, `.mp4`, poster)
│   ├── downloads/             # Downloadable press kit (`tamal-rosita-press-kit.zip`)
│   └── vendor/three/          # Pinned local three.js (`v0.187.0`, <= 200 KB gz)
├── _source/                   # Raw art masters (`.kra`, `.aseprite`, high-res covers, OG backdrop) — excluded from `_site/`
├── tools/                     # Node 20+ asset generators & QA verification scripts — excluded from `_site/`
└── docs/                      # Developer guides, QA budgets, roadmap & historical archive — excluded from `_site/`
```

### Common Edit Cheat Sheet

| I want to…                                         | Where to edit                                                                                                              |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Add a game or update a game year / link            | `_projects/<slug>.md` **and** `_projects/es-<slug>.md` (§4)                                                                |
| Post a devlog / news update                        | `_data/news.yml` (§5)                                                                                                      |
| Edit UI strings in English & Spanish               | `_data/i18n/en.yml` **and** `_data/i18n/es.yml`                                                                            |
| Update **The Team** or **Artistic Collaborations** | `_data/team.yml` (`assets/img/team/`) or `_data/collaborations.yml` (`assets/img/collabs/`) — static `64×64` lossless WebP |
| Change studio social URLs                          | `_data/socials.yml`                                                                                                        |
| Update the game jam timeline                       | `_data/jams.yml`                                                                                                           |
| Update `/console/` specs or YouTube Shorts         | `_data/console.yml`                                                                                                        |
| Reorder Home sections                              | `_layouts/home.html` (`hero` → `game-select` → `whats-new` → `studio-duo`)                                                 |
| Reorder About sections                             | `_layouts/about.html` (`story` → `craft` → `team` → `collaborations` → `save-files` → `connect`)                           |
| Tune colors, typography, or spacing                | `assets/css/tokens.css` and `assets/css/themes/{night,dmg,day}.css`                                                        |

---

## 4. Adding or Updating a Game

Every game has **its own dedicated EN & ES page** (`/projects/<slug>/` and `/es/projects/<slug>/`, `itch_only: false`) featuring an upper-middle **Play on itch.io** spotlight button.

1. **Updating an existing game's year or itch.io URL:**
   - Update `year:` or `play_url:` identically in **both** `_projects/<slug>.md` and `_projects/es-<slug>.md` (plus `_data/jams.yml` if it is a jam entry).
   - Run `node tools/validate-games.mjs` and regenerate its Open Graph card if the title, cover, year, or URL changed (`node tools/make-og.mjs`).
2. **Adding a new game:**
   - Place the high-res cover master in `_source/covers/<Name>.png` (10:9 friendly, ≥ `320×288`).
   - Register the cover in `tools/assets.manifest.json` & `tools/covers-map.json`, then run `node tools/optimize-images.mjs` to generate `assets/img/covers/<slug>.webp` and `<slug>-160.webp`.
   - Create `_projects/<slug>.md` (`lang: en`, `permalink: /projects/<slug>/`) and `_projects/es-<slug>.md` (`lang: es`, `permalink: /es/projects/<slug>/`) with matching `ref: <slug>` and shared metadata fields.
   - Note: While `screenshots: []` is empty (and `more_soon` is not `false`), the game page automatically shows a friendly _"Come back soon for more"_ banner below the overview. Once screenshots or animated `.gif` gameplay clips (`assets/img/screenshots/<slug>/`, `≤ 600 KB` for `.gif` / `≤ 250 KB` for static WebP, optional `animated: true` + `pixel: true`) are added, populate `screenshots:` (or set `more_soon: false`) to hide that banner.
   - **Storefront layout order (`_layouts/game.html`):** Hero (normalized fixed `16:10` inline gallery + Quickfacts + top-right Share icon) → Non-circular Catalog Bar (`1 / N`, no wrap-around at first/last game) → Overview (`About This Game`) + sticky `Game Details` sidebar → `More Games` → Bottom `Credits & License`.
   - Validate and generate Hero-matched `1200×630` Open Graph PNGs:
     ```bash
     node tools/validate-games.mjs
     node tools/make-og.mjs --write-frontmatter
     ```

---

## 5. Posting News & Regenerating Open Graph Cards

- **News (`_data/news.yml`):** Prepend a new item with `id`, `date` (`YYYY-MM-DD`), `tag` (`release|devlog|console|jam|event`), `title.{en,es}`, `text.{en,es}`, and optional `link.{en,es}`. Home displays the 3 newest items, `/news/` shows all, `/feed.xml` updates automatically, and returning visitors see `NEW` badges.
- **Open Graph / Discord Embed Cards (`tools/make-og.mjs`):** Renders `assets/img/og/default.png`, `default-es.png`, and all 30 `<slug>-{en,es}.png` cards over `_source/og/bg-dark-hero.png` using the untouched `assets/img/brand/logo-wordmark-stacked-light-{1x,3x}.png` logo, untouched mascot, and Hero buttons.

---

## 6. Release & Rollback Workflow

1. Run the verification suite in [../02-quality/01-testing-and-budgets.md](../02-quality/01-testing-and-budgets.md).
2. Open a PR from your working branch (`redesign` or feature branch) → `main`, verify live preview links and embeds, and merge.
3. Tag the release using SemVer (`v0.4.0`, `v0.5.0`, …, up to `v1.0.0`):
   ```bash
   git tag -a v0.4.0 -m "Tamal Rosita v0.4.0" && git push origin v0.4.0
   ```
4. **Fast Rollback on `main`:** `git revert -m 1 <merge-sha>` (or `git revert <sha>`) and `git push origin main` — GitHub Pages redeploys within ~1–2 minutes.

---

## 7. Troubleshooting

| Symptom                                                     | Fix                                                                                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Liquid syntax error (`Unknown operator =`) after formatting | Never run HTML Prettier on Jekyll templates; `.prettierignore` excludes `_includes/`, `_layouts/`, root HTML templates, `head-boot.js`, and `sfx.js`. |
| Flash of wrong theme on load                                | Keep `{% include head-boot.html %}` inline and before CSS in `_includes/head.html` (`< 1024 B`).                                                      |
| WebGL canvas hidden behind section                          | Ensure parent sections (`#games`) stay `background: transparent` when `html.is-carousel-fx-ready` is set; inspect `?debug=fx`.                        |
| Discord shows old Open Graph card                           | Discord caches embeds aggressively; append `?v=0.4` when testing a freshly deployed URL.                                                              |
| Pixel art looks blurry                                      | Add `.tr-pixel` and scale by integer multiples of the sprite's base dimensions.                                                                       |
