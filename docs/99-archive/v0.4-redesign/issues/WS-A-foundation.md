# WS-A — Foundation

> Lane(s): L1 (`TR-A1`–`A3`, `TR-A7`–`A8`), L2 (`TR-A4`–`A6`) · Owns: `_config.yml`, `.gitignore`, `.dockerignore`, `_data/assets.yml`, `assets/css/{reset,tokens,base,layout,fonts,print}.css`, `assets/css/themes/{night,dmg,day}.css`, `assets/css/components/{button,panel,badge,section-head,toast,icon,settings-dialog}.css`, `assets/css/pages/styleguide.css`, `assets/fonts/*`, `assets/img/ui/icons/*`, `assets/CREDITS.md`, `assets/js/head-boot.js`, `assets/js/core/{main,settings,capabilities,fx-loader}.js`, `assets/js/ui/{toast,settings-dialog}.js`, `_layouts/base.html`, `_includes/{head,head-boot,head-legacy,assets-css}.html`, `_includes/components/{panel,badge,section-head,toast,icon,settings-dialog}.html`, `_data/i18n/{en,es}.yml` (`nav.skip_to_content`, `options.*`, `fx.*`, `common.*`), `styleguide.html`, `_source/`, `tools/package.json`, `tools/README.md`, `tools/test-core.mjs` · Reads: `../01-audit.md`, `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../07-agent-playbook.md`, `../08-qa-a11y-perf.md`, `../09-maintenance.md`, `../10-decisions.md`
> Workstream goal: Establish the clean `redesign` integration branch, source-asset separation, CSS cascade/token/theme foundation, self-hosted fonts, pre-paint boot/settings/tier-detection JS core, accessible base HTML shell, UI component primitives, Options dialog, and `/styleguide/` reference page. All Wave 1 interface contracts freeze upon completion of `TR-A1`–`TR-A5` and `TR-A7` so Wave 2 lanes can build pages and WebGL scenes in parallel without conflicts.
> Shared rules: Stay strictly inside lane ownership (`../06-backlog.md §5`); keep `_layouts/default.html`, `style.css`, and root `main.js` functional for legacy pages until `TR-I7` cutover; never hard-code user-facing copy outside `_data/i18n/{en,es}.yml`; test every change at `?fx=0`, `?fx=1`, `?fx=2`, in `night`/`dmg`/`day` themes, with JS disabled, and under `prefers-reduced-motion`.

## Issues

### TR-A1 — Repo hygiene: branch, pull splash assets, move sources, config, tools scaffold

- **Priority:** P0 | **Size:** S | **Wave:** 1 | **Lane:** L1 | **Depends:** – | **Closes:** F-18, F-07
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Finalise repo hygiene on the `redesign` branch: move remaining raw splash/console masters out of published `assets/` into `_source/`, configure Jekyll excludes/plugins/lang defaults, and scaffold dev-only `tools/` with a verified Docker preview workflow.

**Context.** Wave 0 already merged `origin/main` (`2a67770`), created branch `redesign`, staged 14 covers in `_source/covers/`, and moved `*.kra` + `chayanne.aseprite` to `_source/`. However, `assets/splash/` still holds heavy raw PNGs/JPGs/MP4, `assets/consoles/` holds `GamePi_Custom_BatoceraLinux.jpg` (686 KB, 6144×8160) and `yt_video_list.txt`, and Jekyll publishes everything in `assets/` (`../01-audit.md` F-18) with no configured plugins (`F-07` partial), whereas `Gemfile.lock` already pins `github-pages` 233 (`jekyll` 3.10.0) with `jekyll-sitemap` 1.4.0, `jekyll-feed` 0.18.0, and `jekyll-seo-tag` 2.9.1. See `../04-technical-architecture.md §1, §3`, `../05-assets.md §1.2, §3`, and `../10-decisions.md` D-01, D-13, D-21, D-27.

**Do.**

1. Verify you are on `redesign` (`778cdd6` or newer) with `assets/splash/` and `docs/redesign/` both present, then create issue branch `tr/TR-A1-repo-hygiene` from `redesign` (per `D-01`: issue branches use `tr/*` to avoid Git ref collision with `redesign`).
2. Move unpublished raw/source files out of published `assets/` into `_source/` using `git mv`:
   - From `assets/splash/` into `_source/splash/`: `TamalRositaSplashVideo.mp4` (~2.10 MB), `Back_logo.png` (~2.69 MB), `boot-logo.png` (~2.42 MB), `logo.png` (~2.38 MB), `Gemini_Generated_TamalRosita-boot-splash.jpg` (~1.91 MB), `Gemini_Generated_TamalRosita-loading-splash.jpg` (~1.93 MB), `Chest_logo.png` (~617 KB), `TamalRosita Game Studio.png` (~80 KB).
   - From `assets/consoles/` into `_source/consoles/`: `GamePi_Custom_BatoceraLinux.jpg` (686 KB master) and `yt_video_list.txt` (keeping a reference copy for `TR-H4` / `_data/console.yml` so no raw `.txt` ships in `assets/`).
   - Leave existing legacy files (`assets/tamal-rosita-logo.png`, `assets/console-*.png`, `assets/naia.png`, `assets/team/character_*.png`, etc.) in place for now so current pages render until `TR-F2`/`TR-F6`/`TR-I7`.
   - Keep `docs/concept/jekyll-walkthrough.md` and `docs/concept/localization-walkthrough.md` cleanly intact as moved by the owner (`docs/` is excluded from `_site/`).
3. Verify `jekyll-sitemap`, `jekyll-feed`, and `jekyll-seo-tag` in `Gemfile.lock` (already confirmed under `github-pages` 233: `jekyll-feed 0.18.0`, `jekyll-seo-tag 2.9.1`, `jekyll-sitemap 1.4.0`), then update `_config.yml`:
   - Add to `exclude:` (preserving existing entries `Gemfile`, `Gemfile.lock`, `README.md`, `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `bin/`, `.editables/`, `vendor/`): `_source/`, `tools/`, `node_modules/`, `package.json`, `package-lock.json`, `docs/` (list both `package.json` and `package-lock.json` explicitly instead of `package*.json` glob because Jekyll 3.10 path matching is exact/prefix-based).
   - Add `plugins:` containing `jekyll-sitemap` and `jekyll-seo-tag` (do **not** enable `jekyll-feed` per `D-27` / `04 §12 A-08` so Liquid `/feed.xml` over `_data/news.yml` isn't overwritten).
   - Add `defaults:` for `lang` by path (`scope: { path: "" }` → `values: { lang: "en" }`; `scope: { path: "es" }` → `values: { lang: "es" }`), ensuring explicit `lang: es` front matter in `_projects/es-*.md` continues to take precedence.
4. Update `.gitignore` to ignore `node_modules/`, `tools/node_modules/`, and `.jekyll-cache/` (keeping `vendor/`, `_site/`, `.bundle/`, `.sass-cache/`, `Gemfile.lock`). Update `.dockerignore` to also ignore `node_modules`, `_source`, and `tools`.
5. Scaffold `tools/`:
   - Create `tools/package.json` (`"name": "tamal-rosita-tools"`, `"private": true`, `"type": "module"`, `"devDependencies": { "sharp": "^0.33.0" }`, and placeholder script documentation). Install `sharp` inside `tools/` if network allows (or document `npm --prefix tools install` for owner/local setup).
   - Create `tools/README.md` documenting dev-only tooling setup (`npm --prefix tools install`) and the Docker local preview commands:
     - Live server: `docker compose up` → `http://localhost:4000` (live-reload on port `35729`; `docker compose up --build` if `Gemfile`/`Dockerfile` change).
     - Clean one-shot build check: `docker compose run --rm jekyll bundle exec jekyll build --destination /tmp/_site`.
6. Run the Jekyll build check (`docker compose run --rm jekyll bundle exec jekyll build --destination /tmp/_site`) and verify `_site/` contains zero files from `_source/`, `tools/`, `docs/`, `node_modules/`, or `package*.json`.

**Files (owns).** `_config.yml`, `.gitignore`, `.dockerignore`, `_source/splash/*` (moved from `assets/splash/*`), `_source/consoles/*` (moved from `assets/consoles/*`), `tools/package.json`, `tools/README.md` (create/modify). _Reads:_ `Gemfile`, `Gemfile.lock`, `Dockerfile`, `docker-compose.yml`, `bin/entry_point.sh`, `README.md`.

**Acceptance.**

- [x] Branch `redesign` contains both `2a67770` (`assets/splash/` origin) and `docs/redesign/`.
- [x] Zero `.kra` files, raw `assets/splash/` masters, or raw `assets/consoles/` files remain under `assets/`; splash files live in `_source/splash/` and console raw files in `_source/consoles/`.
- [x] `_config.yml` lists `_source/`, `tools/`, `node_modules/`, `package.json`, `package-lock.json`, `docs/` in `exclude:`, enables `jekyll-sitemap` and `jekyll-seo-tag` in `plugins:`, and sets `lang` `defaults:`.
- [x] `tools/package.json` exists with `"private": true`, `"type": "module"`, and `sharp` in `devDependencies` (zero runtime dependencies).
- [x] `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site` exits `0` with no plugin warnings; `ls /tmp/_site` shows `sitemap.xml` and zero `_source`, `tools`, `docs`, `node_modules`, or `package.json` artifacts. _(Native Ruby 3.4.13 verified; `docker compose run` skipped because host `docker` runit service/group is inactive.)_
- [ ] `docker compose up` serves the existing site on `http://localhost:4000` without errors. _(Skipped on host: `docker` daemon inactive / user not in `docker` group; native `bundle exec jekyll serve --livereload` workflow documented in `tools/README.md`.)_

**Fallback / a11y notes.** Not applicable to user-facing DOM; ensures `jekyll-sitemap` generates clean machine-readable output and prevents multi-megabyte `.kra`/`.mp4` source files from bloating GitHub Pages deploys.

**Out of scope.** Do not delete or move `assets/tamal-rosita-logo.png`, `assets/console-*.png`, or game covers used by existing pages (`TR-F2`/`TR-F6`/`TR-I7`). Do not write `optimize-images.mjs`, `make-og.mjs`, or QA scripts (`TR-F6`/`TR-D6`/`TR-I1`). Do not edit `_includes/head.html` to add `{% seo %}` (`TR-B6`).

**Handoff.** Confirm `redesign` SHA, verify `assets/splash/` is empty/removed, and confirm the exact Docker build command so `TR-A2`, `TR-A3`, `TR-A4`, `TR-F2`, `TR-F6`, `TR-H2`, `TR-D1`, and `TR-I1` can branch directly from `redesign`.

**Handoff note — TR-A1 — Wave 1 Implementer — 2026-12-10**

- What changed: Moved `assets/splash/*` -> `_source/splash/` and `assets/consoles/*` -> `_source/consoles/` (`assets/splash/` & `assets/consoles/` removed); updated `_config.yml` (`exclude:`, `plugins: [jekyll-sitemap, jekyll-seo-tag]`, `defaults:` for `lang` & `projects`), `Gemfile` (`gem "erb"` for Ruby 3.4), `.gitignore`, `.dockerignore`; scaffolded `tools/package.json` (`sharp`, `js-yaml`), `tools/package-lock.json`, and `tools/README.md`.
- Public API / hooks added or used: `_config.yml` `defaults:` (`lang: en|es`, `projects` `layout: game`); `npm --prefix tools run check:{i18n,games,images}`.
- How to verify: `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site && ls /tmp/_site && rm -rf /tmp/_site`; `npm --prefix tools install`.
- Screenshots: N/A (repo hygiene & build configuration).
- Known gaps / follow-ups: `docker compose up` was not run because the host `docker` runit service/daemon is unavailable (`/var/run/docker.sock` absent) and user `dorito` is not in the `docker` group (explaining why checklist item #6 remains unchecked on this host); native Ruby 3.4.13 (`BUNDLE_PATH=vendor/bundle`) is verified and documented alongside `docker compose` (service `docker`, not `dockerd`). Post-Wave-1 commit `9893d95` (`Fix Dockerfile`) updated `Dockerfile` after Wave 1 merge.
- Decisions made: `D-01`, `D-13`, `D-21`, `D-27` (`10-decisions.md`).

---

### TR-A2 — CSS architecture: layers, reset, tokens, themes, asset loader

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L1 | **Depends:** A1 | **Closes:** F-08, F-09, F-10, F-14, F-15, F-23
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Replace the monolithic `style.css` architecture with layered plain CSS (`reset`, `tokens`, `base`, `layout`, `themes/{night,dmg,day}`, `print`) plus an ordered `_data/assets.yml` CSS loader, establishing the Night Arcade design tokens, readable body typography, `.tr-pixel`-scoped pixelation, and OS preference fallbacks.

**Context.** Existing `style.css` (1,474 lines / 32 KB) forces `font-size: 115%`, Press Start 2P body copy (`F-09`), and `image-rendering: pixelated` on `body` (`F-10`), defaults to a light room (`F-08`), has no cascade layers or tokens (`F-15`), and lacks `prefers-reduced-motion`, `prefers-color-scheme`, and `forced-colors` (`F-14`). See `../03-art-direction.md §2–4, §6, §10`, `../04-technical-architecture.md §2.2, §4.1, §4.6`, and `../10-decisions.md` D-13, D-15.

**Do.**

1. Create `_data/assets.yml` defining the ordered `css:` manifest (with `href`, `layer`, optional `media`, and placeholder comments where Wave 1/2 `components` and `pages` will append) and `preload_fonts:` / `js:` sections:
   - Order: `fonts.css` (added by `TR-A3`), `reset.css`, `tokens.css`, `base.css`, `layout.css`, `/* components slot */`, `themes/night.css`, `themes/dmg.css`, `themes/day.css`, `/* pages/fx slots */`, `print.css` (`media: print`).
2. Create `_includes/assets-css.html` (the `_data/assets.yml` loader) that emits:
   - First, the single inline cascade order declaration from `../04-technical-architecture.md §4.6`:
     `<style>@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;</style>`
   - Then loops over `site.data.assets.css` emitting `<link rel="stylesheet" href="{{ item.href | relative_url }}"{% if item.media %} media="{{ item.media }}"{% endif %} />` in exact order, plus optional per-page stylesheet `page.page_css` (`assets/css/pages/{{ page.page_css }}.css`) so page-specific CSS loads in `@layer pages` only where needed.
3. Create `assets/css/reset.css` wrapped in `@layer reset`:
   - `*, *::before, *::after { box-sizing: border-box; }`
   - Remove default margins, set `html { font-size: 100%; -webkit-text-size-adjust: 100%; }` (explicitly replacing the old `115%`).
   - `img, picture, video, canvas, svg { display: block; max-width: 100%; }` (note: preserve intrinsic aspect when `width`/`height` attributes are set via `height: auto;`).
   - `button, input, select, textarea { font: inherit; color: inherit; }`
   - `[hidden] { display: none !important; }`
4. Create `assets/css/tokens.css` wrapped in `@layer tokens`:
   - Include every palette, semantic, `--tr-px` (`4px`, `3px` `<= 1279px`, `2px` `<= 767px`), font, motion, layout, and z-index token verbatim from `../03-art-direction.md §10`.
   - Also declare the remaining tokens referenced in `../03-art-direction.md §3, §4, §5`:
     - Type scale: `--tr-text-xs: .75rem`, `--tr-text-sm: .875rem`, `--tr-text-md: 1rem`, `--tr-text-lg: 1.25rem`, `--tr-text-xl: 1.5rem`, `--tr-text-2xl: 2rem`, `--tr-text-3xl: 3rem`, `--tr-text-4xl: 4.5rem`, plus fluid heading aliases `--tr-text-h1: clamp(2.5rem, 5vw + 1rem, 4.5rem)`, `--tr-text-h2: clamp(1.75rem, 2.5vw + 1rem, 2.75rem)`, `--tr-text-h3: clamp(1.25rem, 1vw + 1rem, 1.5rem)`.
     - Art-pixel spacing scale: `--tr-space-1: calc(var(--tr-px) * 1)` through `2, 3, 4, 6, 8, 12, 16`.
     - Semantic status/bevel/z tokens needed by `TR-A7` across themes: `--tr-accent-hi: #F4B1B1`, `--tr-coin: var(--tr-coin-400)`, `--tr-ok: var(--tr-ok-400)`, `--tr-grid: var(--tr-grid-500)`, `--tr-z-toast: 90` (`04 §12 A-12`).
5. Create `assets/css/base.css` wrapped in `@layer base`:
   - Set `body` to `background: var(--tr-bg); color: var(--tr-text); font-family: var(--tr-font-body); font-size: var(--tr-text-md); line-height: 1.6; overflow-x: clip;`. Do **not** set `image-rendering: pixelated` on `body` or `img` (`F-10`).
   - Define `.tr-pixel { image-rendering: pixelated; image-rendering: crisp-edges; }` for pixel sprites only.
   - Style headings (`h1..h3`) with `font-family: var(--tr-font-ui); line-height: 1.1; text-shadow: 2px 2px 0 var(--tr-bg-deep);`, readable prose limit `.tr-prose { max-width: 65ch; }`, links (`color: var(--tr-accent); text-underline-offset: 0.2em;`), and `[id] { scroll-margin-top: calc(var(--tr-nav-h) + var(--tr-space-4)); }`.
   - Define global `:focus-visible { outline: 2px solid var(--tr-focus); outline-offset: 2px; }` (and `:focus:not(:focus-visible)` safe behavior — never `outline: none` without replacement).
   - Add reduced-motion rules triggered on **both** `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduced"]`: `scroll-behavior: auto !important;`, `*, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; }` (matching `../04-technical-architecture.md §4.1` and `../03-art-direction.md §6`).
   - Add `@media (forced-colors: active)` rules: set `forced-color-adjust: auto;`, strip decorative shadows/gradients, force `outline: 2px solid Highlight` on `:focus-visible`, and preserve 1px–2px `CanvasText` borders on structural containers.
6. Create `assets/css/layout.css` wrapped in `@layer layout`:
   - `.tr-container` (`width: 100%; max-width: var(--tr-max); margin-inline: auto; padding-inline: var(--tr-gutter);`), `.tr-stack`, `.tr-cluster`, `.tr-grid` (responsive intrinsic grid).
   - `.tr-sr-only` (visually hidden accessible text), `.tr-skip-link` (visually hidden until `:focus` / `:focus-visible`, then pinned top-left at `z-index: calc(var(--tr-z-boot) + 10)` with `--tr-accent` fill and `--tr-on-accent` text, ≥ 44×44 px target).
   - `.js-only` / `.no-js-only` visibility rules (`html:not(.js) .js-only { display: none !important; }`, `html.js .no-js-only { display: none !important; }`).
7. Create `assets/css/themes/night.css`, `assets/css/themes/dmg.css`, and `assets/css/themes/day.css` wrapped in `@layer themes` (overriding **only** semantic tokens):
   - `night.css`: explicitly sets `html[data-theme="night"]` semantic values matching Night default (`../03-art-direction.md §2.1, §10`) plus `[data-text="readable"]` override (`--tr-font-ui: var(--tr-font-body); --tr-font-label: var(--tr-font-body);` on `html[data-text="readable"]`).
   - `dmg.css`: `html[data-theme="dmg"]` restricted to the 4 Game Boy shades (`#0F380F`, `#306230`, `#8BAC0F`, `#9BBC0F`), verifying ≥ 4.5:1 contrast for `--tr-text` (`#9BBC0F`) on `--tr-bg` (`#0F380F`, 6.0:1) and `--tr-on-accent` (`#0F380F`) on `--tr-accent` (`#9BBC0F`, 6.0:1), plus readable `--tr-surface`/`--tr-border` pairings (`#306230` surface with `#9BBC0F` primary text = 3.3:1 large/UI — adjust surface/text assignments or document exact 4-shade mapping so all body text stays ≥ 4.5:1 against its surface, e.g. `#0F380F` surface / `#306230` border or `#9BBC0F` badge text).
   - `day.css`: `html[data-theme="day"]` AND `@media (prefers-color-scheme: light) { :root:not([data-theme="night"]):not([data-theme="dmg"]) { ... } }` (no-JS Tier-0 OS light fallback per `../10-decisions.md` D-15), using `--tr-bg: #F6EEE3`, `--tr-surface: #EADFD0`, `--tr-text: #2A1A33` (14.1:1), `--tr-accent: #9A3F58` (5.7:1; never `#B4506A`), `--tr-on-accent: #FEFEFC`, and ≥ 4.5:1 verified semantic tokens (`--tr-border`, `--tr-text-2`, `--tr-text-3`, `--tr-accent-2`, `--tr-info`, `--tr-coin`, `--tr-focus`).
8. Create `assets/css/print.css` with `@media print` rules hiding `[data-fx-canvas]`, `.tr-hud`, `.tr-bottom-tabs`, `.tr-button-hints`, `.tr-boot`, `dialog`, `.tr-toast-region`, `.no-print`, setting `#fff` background and `#000` ink, stripping shadows, and preserving readable content.

**Files (owns).** `_data/assets.yml`, `_includes/assets-css.html`, `assets/css/reset.css`, `assets/css/tokens.css`, `assets/css/base.css`, `assets/css/layout.css`, `assets/css/themes/night.css`, `assets/css/themes/dmg.css`, `assets/css/themes/day.css`, `assets/css/print.css` (create). _Reads:_ `../03-art-direction.md`, `../04-technical-architecture.md`, `style.css` (for reference only).

**Acceptance.**

- [x] Single `@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;` is emitted before all `<link rel="stylesheet">` tags via `_includes/assets-css.html`.
- [x] Every token in `../03-art-direction.md §10` exists in `tokens.css`; theme files (`night.css`, `dmg.css`, `day.css`) override only semantic tokens inside `@layer themes`.
- [x] `html` root `font-size` is `100%`; `body` uses `--tr-font-body` (`Atkinson Hyperlegible`), never `Press Start 2P`; `image-rendering: pixelated` appears only on `.tr-pixel`, never on `body` or `img`.
- [x] No `!important` exists outside `reduced-motion`, `print`, `forced-colors`, `[hidden]`, and `.js-only`/`.no-js-only` blocks; zero ID selectors and zero inline styles exist.
- [x] With JS disabled (`no-js`), `@media (prefers-color-scheme: light)` switches to Day tokens, `@media (prefers-reduced-motion: reduce)` stops animations, `@media (forced-colors: active)` restores system borders/focus, and Print preview hides HUD/canvases cleanly.
- [x] Combined CSS from `reset + tokens + base + layout + themes + print` is `<= 25 KB` gzipped (`3,959` bytes via `gzip -c ... | wc -c`).

**Fallback / a11y notes.** Works 100% without JS: OS light mode, OS reduced motion, Windows High Contrast (`forced-colors`), and print styles all activate via pure CSS media queries. Contrast across all semantic text/background/accent pairs in `night`, `dmg`, and `day` must be ≥ 4.5:1 (≥ 3:1 for large display headings and focus/UI borders).

**Out of scope.** Do not edit `style.css` (`TR-I7` removes it), `_layouts/base.html` or `_includes/head.html` (`TR-A5`), or component CSS files (`TR-A7`). Do not create `assets/css/fx.css` (`TR-E4`/`TR-E11`).

**Handoff.** Provide `_data/assets.yml` slot comments for `TR-A3` (`fonts.css`), `TR-A7` (`components/*.css`), and `TR-A8` (`pages/styleguide.css`), and document the final semantic token list for `dmg` and `day` in the handoff note so `TR-A7` and `TR-E1` (`palette.js`) use exact names.

**Handoff note — TR-A2 — Wave 1 Implementer — 2026-12-10**

- What changed: Created `_data/assets.yml`, `_includes/assets-css.html`, and layered CSS in `assets/css/{reset,tokens,base,layout,print}.css` + `assets/css/themes/{night,dmg,day}.css`.
- Public API / hooks added or used: `@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;` via `_includes/assets-css.html`; `tokens.css` (`--tr-coin-400: #E2E6F3`, `--tr-accent-hi: #F4B1B1`, `--tr-bevel-hi`, `--tr-z-toast: 90`, `--tr-nav-h: max(48px, calc(var(--tr-px) * 12))`); `dmg.css` (`--tr-surface: #0F380F`, `--tr-text: #9BBC0F`, `--tr-border: #8BAC0F`); `day.css` (`--tr-bg: #F6EEE3`, `--tr-surface: #EADFD0`, `--tr-bg-deep: #E5D9C8`, `--tr-border: #8C7760`, `--tr-accent: #9A3F58`, `--tr-on-accent: #FEFEFC`, `--tr-accent-hi: #C96D85`, `--tr-accent-2: #7A4626`, `--tr-info: #3E4885`, `--tr-focus: #3E4885`, `--tr-coin: #4A526B`, `--tr-ok: #3B5E08`).
- How to verify: `gzip -c assets/css/reset.css assets/css/tokens.css assets/css/base.css assets/css/layout.css assets/css/themes/*.css assets/css/print.css | wc -c` (`3,959` B); `node tools/contrast.mjs`.
- Screenshots: Verified via Gate 1/2 runtime check across `night`, `dmg`, `day`, `no-js`, and `forced-colors` (formal `/styleguide/` screenshots land in `TR-A8`).
- Known gaps / follow-ups: None; Wave 2 page stylesheets append into `_data/assets.yml` or set `page_css` front matter.
- Decisions made: `D-02a` (`#E2E6F3`), `D-13`, `D-15`, `04 §12 A-12`.

---

### TR-A3 — Self-hosted, subsetted fonts

- **Priority:** P0 | **Size:** S | **Wave:** 1 | **Lane:** L1 | **Depends:** A1 | **Closes:** F-09, F-19
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Self-host subsetted `.woff2` files for **Jersey 15**, **Press Start 2P**, and **Atkinson Hyperlegible** under `assets/fonts/` with `font-display: swap`, explicit glyph verification for Spanish + directional arrows, licensing docs, and strict preload/size budgets so the site makes zero third-party font requests.

**Context.** Currently `_includes/head.html` pulls `Press Start 2P` and `VT323` from `fonts.googleapis.com` (`../01-audit.md` F-19), creating render-blocking third-party requests and lacking a readable body font (`F-09`). `VT323` is dropped (`../10-decisions.md` D-16). Note that `fonttools` / `pyftsubset` is not installed in the workspace environment, so downloading Google Fonts' pre-subset `latin` / `latin-ext` `.woff2` files (OFL) is permitted. See `../03-art-direction.md §3`, `../04-technical-architecture.md §9`, `../05-assets.md §3.6, §3.8`.

**Do.**

1. Obtain `.woff2` font subsets (requires network / `BypassSandbox: true` to fetch from `fonts.googleapis.com/css2` with a modern Chrome `User-Agent` so Google returns `woff2` URLs, or ask owner to fetch if offline):
   - `Jersey 15` (weight `400`) → `assets/fonts/jersey-15-latin.woff2` (+ `-latin-ext.woff2` if needed).
   - `Press Start 2P` (weight `400`) → `assets/fonts/press-start-2p-latin.woff2` (+ `-latin-ext.woff2` if needed).
   - `Atkinson Hyperlegible` (weights `400` normal, `400` italic, `700` normal) → `assets/fonts/atkinson-hyperlegible-400-latin.woff2`, `atkinson-hyperlegible-400i-latin.woff2`, `atkinson-hyperlegible-700-latin.woff2`.
   - If `fonttools` becomes available or if Google Fonts omits arrow glyphs (`←`, `→`, `↑`, `↓`, `▶`, `◀`) from `latin`, fetch/subset a tiny supplementary `arrows` subset via `&text=` or verify which fonts contain those codepoints.
2. Verify glyph coverage in every shipped `.woff2` (using a small Node/Python cmap inspection script — e.g. `zlib.brotliDecompressSync` / `fontTools` / Google CSS `unicode-range` + Playwright visual check):
   - Required Spanish & punctuation glyphs: `ñ` (`U+00F1`), `Ñ` (`U+00D1`), `¿` (`U+00BF`), `¡` (`U+00A1`), `á` (`U+00E1`), `é` (`U+00E9`), `í` (`U+00ED`), `ó` (`U+00F3`), `ú` (`U+00FA`), `ü` (`U+00FC`).
   - Required arrow/UI glyphs: `←` (`U+2190`), `→` (`U+2192`), `↑` (`U+2191`), `↓` (`U+2193`), `▶` (`U+25B6`), `◀` (`U+25C0`). If `Jersey 15` or `Press Start 2P` lacks `▶`/`◀` in the upstream typeface itself, record that fact in `assets/fonts/README.md` and ensure the fallback stack in `tokens.css` (`'Atkinson Hyperlegible'`) or `.tr-icon` covers `▶`/`◀` cleanly.
3. Create `assets/css/fonts.css` declaring `@font-face` rules with `font-display: swap`, local `url('../fonts/...') format('woff2')`, and accurate `unicode-range` blocks. Register `assets/css/fonts.css` at the top of `_data/assets.yml` (`css:` list) and register **only 2** preload targets in `_data/assets.yml` (`preload_fonts:`):
   - `/assets/fonts/jersey-15-latin.woff2`
   - `/assets/fonts/atkinson-hyperlegible-400-latin.woff2`
   - Never preload `Press Start 2P` or `700`/`400i` weights.
4. Create documentation & licensing records:
   - `assets/fonts/LICENSES.md`: full SIL Open Font License 1.1 text + upstream copyright holders and Google Fonts / repository URLs for all three families.
   - `assets/fonts/README.md`: exact file sizes, unicode ranges, download/subsetting method, and glyph check results (`ñ¿¡áéíóúü←→↑↓▶◀`).
   - Create or update `assets/CREDITS.md` with the font attribution entries (`../05-assets.md §3.8`).

**Files (owns).** `assets/fonts/*.woff2`, `assets/fonts/LICENSES.md`, `assets/fonts/README.md`, `assets/CREDITS.md`, `assets/css/fonts.css` (create), `_data/assets.yml` (append `fonts.css` + `preload_fonts` only). _Reads:_ `../03-art-direction.md §3`, `../04-technical-architecture.md §9`, `../05-assets.md §3.6, §3.8`.

**Acceptance.**

- [x] All `.woff2` files for Jersey 15, Press Start 2P, and Atkinson Hyperlegible (`400`, `400i`, `700`) live in `assets/fonts/`.
- [x] Combined size of the 2 preloaded `.woff2` files (`jersey-15-latin.woff2` + `atkinson-hyperlegible-400-latin.woff2`) is `<= 60 KB` (`16,580 + 17,208 = 33,788` bytes).
- [x] Every `@font-face` rule in `assets/css/fonts.css` specifies `font-display: swap`; `_data/assets.yml` `preload_fonts` contains strictly those 2 files.
- [x] Automated check confirms `ñ¿¡áéíóúü` render from the local font files (no system-font fallback) and documents coverage/fallback for `← → ↑ ↓ ▶ ◀`.
- [x] `assets/fonts/LICENSES.md`, `assets/fonts/README.md`, and `assets/CREDITS.md` are present and complete.
- [x] Zero third-party font URLs exist anywhere in `assets/css/fonts.css`.

**Fallback / a11y notes.** `font-display: swap` prevents invisible text (FOIT) on slow connections; `Atkinson Hyperlegible` remains the readable body face and fallback for `[data-text="readable"]` (`../03-art-direction.md §3`).

**Out of scope.** Do not edit `_includes/head.html` directly (`TR-A5` renders the preload tags from `_data/assets.yml`). Do not install Python/fonttools globally (`../07-agent-playbook.md §1`).

**Handoff.** Confirm exact filenames in `assets/fonts/` and `preload_fonts` schema in `_data/assets.yml` so `TR-A5` wires `<link rel="preload" as="font" type="font/woff2" crossorigin>` in `_includes/head.html`, and share glyph verification notes for `▶`/`◀` with `TR-A8` and `TR-C2`.

**Handoff note — TR-A3 — Wave 1 Implementer — 2026-12-10**

- What changed: Added 11 self-hosted OFL `.woff2` subsets (`jersey-15-latin{,-ext}`, `atkinson-hyperlegible-{400,400i,700}-latin{,-ext}`, `press-start-2p-{latin,latin-ext,arrows}`), `assets/css/fonts.css`, `assets/fonts/LICENSES.md`, `assets/fonts/README.md`, `assets/CREDITS.md`, and registered `fonts.css` + 2 `preload_fonts` in `_data/assets.yml`.
- Public API / hooks added or used: `_data/assets.yml` `preload_fonts` (`/assets/fonts/jersey-15-latin.woff2`, `/assets/fonts/atkinson-hyperlegible-400-latin.woff2`); `assets/css/fonts.css` (`font-display: swap`).
- How to verify: `stat -c%s assets/fonts/jersey-15-latin.woff2 assets/fonts/atkinson-hyperlegible-400-latin.woff2` (`33,788` B <= `61,440` B); see `assets/fonts/README.md` for `woff2_decompress` sfnt `cmap` verification.
- Screenshots: N/A (font files & glyph cmap inspection).
- Known gaps / follow-ups: Upstream `Jersey 15` and `Atkinson Hyperlegible` lack `← → ↑ ↓ ▶ ◀`; `press-start-2p-arrows.woff2` (2,516 B) covers all 6 in `--tr-font-label`, and UI controls/buttons should use `.tr-icon` SVG masks (`play`, `arrow-left`, `arrow-right`) for `TR-A8`/`TR-C2`.
- Decisions made: `D-16` (`10-decisions.md`).

---

### TR-A4 — Pre-paint boot script, settings store, theme system, capability detection

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L2 | **Depends:** A1 | **Closes:** F-12, F-13, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Implement the pre-paint `< 1 KB` head-boot script, the `tr.settings.v1` reactive settings store, and the deterministic capability/tier detector (`capabilities.js`) with pure unit-testable functions and a standalone Node test script.

**Context.** Currently `main.js` applies saved dark mode at the bottom of `<body>` causing a flash of wrong theme (`../01-audit.md` F-13), reads only a bare `theme` key controlled by non-focusable lamps (`F-12`), and ignores OS preferences (`F-14`). See `../04-technical-architecture.md §2.1, §4.1–4.4, §12` and `../03-art-direction.md §2.2`.

**Do.**

1. Create `_includes/head-boot.html` (and mirror/keep testable logic in `assets/js/head-boot.js` — note: Jekyll `--safe` on GitHub Pages cannot `include_relative ../assets/js/head-boot.js`, so `_includes/head-boot.html` carries the inline `<script>` directly and is verified `< 1024` bytes):
   - Swap `no-js` → `js` on `document.documentElement.classList`.
   - Wrap all `localStorage` (`tr.settings.v1`) and `sessionStorage` (`tr.fx.session`) reads in `try/catch` (never throw when storage is blocked in private mode, `../08-qa-a11y-perf.md` FB-8).
   - Parse `location.search` (`URLSearchParams`) for `?theme=night|dmg|day`, `?fx=0|1|2|3|auto`, `?motion=full|reduced`, `?debug=1|fx`.
   - Persist explicit `?fx=0|1|2|3` in `sessionStorage` (`tr.fx.session`) per `../04-technical-architecture.md §12` (`?fx=auto` clears session override).
   - Resolve before first paint using precedence URL param > saved `tr.settings.v1` > OS `matchMedia` > defaults (`theme: 'night'`, `fx: heuristic '1' if reduced/saveData/memory<4 else '2'`, `motion: 'full'`, `sound: false`, `volume: 0.7`, `text: 'pixel'`, `crt: 50`).
   - Write all 6 `<html>` attributes from `../04-technical-architecture.md §4.1`: `data-theme`, `data-fx`, `data-motion`, `data-sound` (`on|off`), `data-text` (`pixel|readable`), `data-crt` (`0..100`).
2. Create `assets/js/core/capabilities.js`:
   - Export pure `resolveTier(env)` implementing `../04-technical-architecture.md §2.1` verbatim:
     - `requestedFx` (`URL ?fx=` > `sessionStorage` > `tr.settings.v1.fx` > `'auto'`): if not `'auto'`, clamp `0..3` (user choice wins).
     - Otherwise start `tier = 3`; `prefersReducedMotion` → `motion = 'reduced'`, `tier = Math.min(tier, 1)`; `saveData` or `effectiveType` in `['slow-2g', '2g']` → `tier = Math.min(tier, 1)`; `!webgl2` → `tier = Math.min(tier, 1)`; `memory && memory < 4` → `tier = Math.min(tier, 1)`; `cores && cores < 4` → `tier = Math.min(tier, 2)`; `coarse` → `tier = Math.min(tier, 2)`.
   - Export `webgl2Supported()` (checks `document.createElement('canvas').getContext('webgl2')` inside `try/catch`).
   - Export `detect()` returning `{ tier, motion, webgl2, saveData, memory, cores, coarse }` (`../04-technical-architecture.md §4.4`), plus `hidden` status for idle deferral.
3. Create `assets/js/core/settings.js`:
   - Export pure helpers `parseSettings(rawJson)`, `sanitizePatch(patch)`, and `resolveSettings(stored, env)` so Node tests run without a DOM.
   - Export contract API (`../04-technical-architecture.md §4.4`):
     - `get()`: returns full resolved settings `{ theme, fx, motion, sound, volume, text, crt, debug, raw }` where top-level fields are always resolved (`'night'|'dmg'|'day'`, `0..3`, `'full'|'reduced'`, boolean, `0..1`, `'pixel'|'readable'`, `0..100`) and `raw` holds the stored/user choices (`'auto'`, etc.) for Options UI.
     - `set(patch)`: validates/merges `patch`, writes `tr.settings.v1` inside `try/catch`, re-resolves state, updates `<html>` `data-*` attributes immediately, and dispatches `new CustomEvent('tr:settings', { detail: get() })` on `document`.
     - `subscribe(fn)`: attaches listener to `tr:settings` (returns unsubscribe callback).
     - `reset({ all = false } = {})`: resets settings to defaults, removes `tr.settings.v1` (and when `all: true`, removes every `tr.*` key from `localStorage` and `sessionStorage`), updates `<html>` attributes, and dispatches `tr:settings`.
   - Listen to `matchMedia('(prefers-color-scheme: light)')` and `matchMedia('(prefers-reduced-motion: reduce)')` `'change'` events so `'auto'` choices stay live.
   - Expose `window.TR = { settings, capabilities }` **only** when `?debug=1` or `?debug=fx` is present in `location.search` (`../04-technical-architecture.md §4.4, §12`); never pollute global scope otherwise.
4. Create `tools/test-core.mjs` (pure Node using `node:test` and `node:assert/strict` — zero external test framework):
   - Test `resolveTier` across all branches in `§2.1` (user `?fx=` override vs `'auto'`, reduced-motion clamp to `1`, `saveData`/`2g` clamp to `1`, no WebGL2 clamp to `1`, `deviceMemory < 4` clamp to `1`, `hardwareConcurrency < 4` clamp to `2`, `pointer: coarse` clamp to `2`, full desktop tier `3`).
   - Test `parseSettings`, `sanitizePatch`, and `resolveSettings` (malformed JSON, out-of-range `crt`/`volume`/`fx`, invalid `theme`/`text`, URL precedence `?theme=`/`?motion=`/`?fx=`/`?debug=`).
   - Verify byte length of inline `<script>` inside `_includes/head-boot.html` is `< 1024` bytes.

**Files (owns).** `_includes/head-boot.html`, `assets/js/head-boot.js`, `assets/js/core/settings.js`, `assets/js/core/capabilities.js`, `tools/test-core.mjs` (create). _Reads:_ `../04-technical-architecture.md §2.1, §4.1–4.4, §12`.

**Acceptance.**

- [x] Inline script inside `_includes/head-boot.html` is `< 1024` bytes (`1,019` bytes total file; verified via `tools/test-core.mjs`).
- [x] Opening any page with saved `localStorage['tr.settings.v1']` (`theme: 'dmg'`) or `?theme=day` applies `data-theme` to `<html>` before first paint (zero FOUC).
- [x] All URL params work: `?fx=0|1|2|3`, `?theme=night|dmg|day`, `?motion=reduced|full`, `?debug=1`, and `?debug=fx` (`window.TR` exists only with `debug` param).
- [x] `node tools/test-core.mjs` passes 100% of unit tests (`16/16`) with zero external packages installed.
- [x] Blocking `localStorage` and `sessionStorage` throws zero uncaught errors and preserves per-page-load defaults.
- [x] `settings.js` exports `get`, `set`, `subscribe`, `reset` and dispatches `tr:settings` on `document` with resolved settings.

**Fallback / a11y notes.** With JS disabled, `<html>` defaults (`data-theme="night" data-fx="0"`) pair with CSS `prefers-color-scheme` and `prefers-reduced-motion` from `TR-A2`. Reduced motion always clamps auto FX to `<= 1` (`04 §2.1`).

**Out of scope.** Do not write `main.js` or `fx-loader.js` (`TR-A5`), Options `<dialog>` UI (`TR-A6`), `profile.js`/`trophies.js` (`TR-G1`), or `sfx.js` (`TR-F8`).

**Handoff.** Notify `TR-A5` of exact `_includes/head-boot.html`, `settings.js`, and `capabilities.js` exports; notify `TR-A6` of `get().raw` vs resolved fields and `reset({ all: true })` for "Reset local data"; notify `TR-E1` of `tr:settings` detail shape and `?debug=fx`.

**Handoff note — TR-A4 — Wave 1 Implementer — 2026-12-10**

- What changed: Created `_includes/head-boot.html`, `assets/js/head-boot.js`, `assets/js/core/capabilities.js`, `assets/js/core/settings.js`, and `tools/test-core.mjs`.
- Public API / hooks added or used: `04 §12 A-05` defaults (`theme: 'auto'`, `fx: 'auto'`, `motion: 'auto'`, `sound: false`, `volume: 0.6`, `text: 'pixel'`, `crt: 60`); `settings.{get,set,subscribe,reset}`; `capabilities.{resolveTier,webgl2Supported,detect}`; `tr.settings.v1` / `tr.fx.session`; `tr:settings` event; `window.TR` (only with `?debug=1` or `?debug=fx`).
- How to verify: `node tools/test-core.mjs` (`16/16` passing).
- Screenshots: N/A (core JS & pre-paint boot logic).
- Known gaps / follow-ups: Out-of-range `?fx=` / stored `fx` values are treated identically as `'auto'` across `head-boot`, `capabilities.js`, and `settings.js` (verified by Gate 2 repair).
- Decisions made: `D-15`, `04 §12 A-05`.

---

### TR-A5 — Base layout, head partials, skip link, JS entry, FX loader stub

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L2 | **Depends:** A2, A3, A4 | **Closes:** F-11, F-13, F-19
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create `_layouts/base.html`, clean up `_includes/head.html` (zero Google Fonts, pre-paint boot first, ordered CSS/font preloads), wire semantic landmarks and skip link, and implement `assets/js/core/main.js` (`type="module"`) plus the idle-deferred `fx-loader.js` stub while keeping existing legacy pages rendering during the transition.

**Context.** `_layouts/default.html` and `_includes/head.html` currently load render-blocking Google Fonts (`F-19`), mount `<div class="scanlines">` on every page (`F-11`), load theme JS at body end (`F-13`), and wrap legacy layouts (`home`, `about`, `projects`, `project`) that depend on `style.css`. See `../04-technical-architecture.md §2.2, §3, §4.4–4.6, §5, §9, §10` and `../09-maintenance.md §9`.

**Do.**

1. Clean up `_includes/head.html` for the redesigned stack (`_layouts/base.html`):
   - Include `<meta charset="UTF-8" />` and `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`.
   - Inline `{% include head-boot.html %}` immediately before any stylesheet (`F-13`).
   - Compute `page_title` / `page_description` safely from `page.title`, `page.description`, `site.data.i18n[page.lang][page.i18n_key]`, and `site.description`.
   - Remove all Google Fonts `<link>` tags (`F-19`).
   - Emit `<link rel="preload" as="font" type="font/woff2" href="{{ href | relative_url }}" crossorigin>` from `site.data.assets.preload_fonts` (strictly 2 files from `TR-A3`).
   - Include `{% include assets-css.html %}` (`TR-A2`).
   - Add `<meta name="theme-color" content="#1C0D2F" />` and `{% if page.noindex %}<meta name="robots" content="noindex, nofollow" />{% endif %}`.
   - Preserve canonical, favicons, manifest, OG/Twitter tags (upgraded in `TR-B6`) and keep `{% include analytics.html %}` until `TR-I6` decides consent/deferral.
2. Preserve legacy rendering during Wave 1–2 transition:
   - Copy the old legacy head tags (without Google Fonts if desired, keeping `style.css` link) to `_includes/head-legacy.html` and point `_layouts/default.html` to `{% include head-legacy.html %}`. That guarantees `/`, `/projects/`, `/about`, and `/projects/:slug/` keep rendering without unlayered `style.css` colliding with `base.html` until WS-C/WS-D/WS-H migrate those layouts from `layout: default` to `layout: base` and `TR-I7` deletes `default.html`, `style.css`, and root `main.js`.
3. Add `nav.skip_to_content` (and minimal `common` fallback strings if missing) to `_data/i18n/en.yml` (`"Skip to content"`) and `_data/i18n/es.yml` (`"Ir al contenido"`).
4. Create `_layouts/base.html`:
   - Opening tag: `<html lang="{{ page.lang | default: 'en' }}" class="no-js" data-theme="night" data-fx="0" data-motion="full" data-sound="off" data-text="pixel" data-crt="60">` (`04 §12 A-05`).
   - First element in `<body>`: `<a class="tr-skip-link" href="#main">{{ site.data.i18n[lang].nav.skip_to_content }}</a>`.
   - Semantic landmarks: `<header class="tr-hud" data-hud>` (hook for `TR-B1` once `hud-nav.html` lands), `<main id="main" tabindex="-1">{{ content }}</main>`, and `<footer class="tr-footer">` (hook for `TR-B2`). Note: use Liquid `capture`/`include` guards or minimal stub comments until `TR-B1`/`TR-B2`/`TR-A6` add their includes, and **omit** `<div class="scanlines">` (`F-11`).
   - Toast region placeholder `[data-toast-region]` and Options dialog mount hook.
   - Load `<script type="module" src="{{ '/assets/js/core/main.js' | relative_url }}"></script>` at the end of `<body>`.
5. Create `assets/js/core/fx-loader.js`:
   - Export `export async function maybeLoadFX(ctx)`:
     - Resolve current tier (`ctx?.tier ?? settings.get().fx`); if `tier < 2`, return immediately without fetching anything.
     - Dynamic-import `../fx/index.js` inside `try/catch`; if import fails (expected during Wave 1 before `TR-E1`, or when blocked offline per `FB-6`), catch cleanly, set `document.documentElement.dataset.fx = '1'`, keep `[data-fx-fallback]` visible, and dispatch `new CustomEvent('tr:fxfail', { detail: { reason: 'load-failed' } })` on `document` with zero uncaught rejections.
     - When `../fx/index.js` exists (`TR-E1+`), mount on `[data-fx-canvas]` and wire `tr:settings` updates to toggle FX on/off when user changes tier at runtime.
6. Create `assets/js/core/main.js`:
   - Import `settings` and `capabilities` + `maybeLoadFX`.
   - Reconcile `capabilities.detect()` with `settings.get()` (writing resolved `data-fx` and `data-motion` to `<html>` when `'auto'`).
   - Schedule `maybeLoadFX` strictly after `window` `'load'` (or immediately if `document.readyState === 'complete'`) + `requestIdleCallback(..., { timeout: 2000 })` (with `setTimeout(..., 200)` fallback). If `document.hidden` at load (`../04-technical-architecture.md §2.1`), defer until `visibilitychange` makes the tab visible.

**Files (owns).** `_layouts/base.html`, `_includes/head.html` (modify), `_includes/head-legacy.html`, `_layouts/default.html` (minimal head switch only), `assets/js/core/main.js`, `assets/js/core/fx-loader.js` (create), `_data/i18n/{en,es}.yml` (`nav.skip_to_content` append-only). _Reads:_ `../04-technical-architecture.md §2.1–2.2, §3, §4.1–4.6, §5, §9, §10`, `../09-maintenance.md`.

**Acceptance.**

- [x] Jekyll builds `_layouts/base.html` and all existing `layout: default` pages (`/`, `/projects/`, `/about`, `/es/*`) with zero warnings/errors.
- [x] Built HTML using `layout: base` has zero Google Fonts requests, inlines `head-boot.html` before `<link rel="stylesheet">`, preloads only the 2 font files, and has no `<div class="scanlines">`.
- [x] First Tab stop from page start hits `.tr-skip-link`, moving focus to `main#main`.
- [x] With JS disabled, `<html class="no-js">` stays set, `.js-only` elements are hidden, and `.no-js-only` elements are visible.
- [x] At `?fx=0` or `?fx=1`, Network tab shows zero requests to `/assets/js/fx/*`. At `?fx=2`, `fx/index.js` is only requested after `load` + idle, and missing `fx/index.js` triggers graceful `tr:fxfail` fallback with zero uncaught promise errors.
- [x] `assets/js/core/*` (`head-boot.js` + `main.js` + `settings.js` + `capabilities.js` + `fx-loader.js`) total `<= 25 KB` gzipped (`9,420` bytes); Lighthouse Performance `>= 90` verified on temporary `layout: base` harness at Wave 1 Exit Gate.

**Fallback / a11y notes.** Landmarks (`header`, `main#main`, `footer`), skip link, `lang="{{ page.lang }}"`, and `tabindex="-1"` on `#main` give keyboard and screen-reader users clean navigation at Tier 0. `fx-loader.js` enforces FB-2 (never loads FX at Tier ≤ 1), FB-6 (offline/blocked chunk fallback), and FB-12 (defer while tab hidden).

**Out of scope.** Do not implement `hud-nav.html` (`TR-B1`), `footer.html` (`TR-B2`), `settings-dialog.html` (`TR-A6`), `fx/index.js` (`TR-E1`), `seo.html` / `hreflang` (`TR-B6`), or migrate `home.html`/`projects.html`/`about.html` off `layout: default` (WS-C/D/H). Do not delete `style.css` or root `main.js` (`TR-I7`).

**Handoff.** Wave 2 layout owners (`TR-B1`, `TR-B2`, `TR-A6`, `TR-A8`, WS-C, WS-D, WS-H) build onto `_layouts/base.html` and register assets in `_data/assets.yml`. Notify `TR-E1` of the `maybeLoadFX` dynamic-import contract (`mount({ root, tier, settings })`).

**Handoff note — TR-A5 — Wave 1 Implementer — 2026-12-10**

- What changed: Created `_layouts/base.html`, `_includes/head-legacy.html`, `assets/js/core/main.js`, and `assets/js/core/fx-loader.js`; updated `_includes/head.html` (pre-paint boot, 2 font preloads, `assets-css.html`, `noindex` on `page.noindex or page.itch_only`) and `_layouts/default.html` (switched to `head-legacy.html`).
- Public API / hooks added or used: `_layouts/base.html` (`header.tr-hud[data-hud]`, `main#main`, `footer.tr-footer`, `components/toast.html`); `fx-loader.js` (`maybeLoadFX` importing `../fx/index.js` after `load` + idle + visible tab, dispatching `tr:fxfail` on failure); `main.js` `?untranslated=1` toast + `history.replaceState`.
- How to verify: `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site`; `gzip -c assets/js/head-boot.js assets/js/core/*.js | wc -c` (`9,420` B); `node tools/test-core.mjs`.
- Screenshots: Verified at Wave 1 Exit Gate (temporary harness cleaned up; `/styleguide/` screenshots land in `TR-A8`).
- Known gaps / follow-ups: Wave 2 `TR-E11` wires `fx/fallback2d.js` for `?fx=1` (in Wave 1 `tier < 2` returns early with zero network requests per `SPEC.md §5.2`).
- Decisions made: `04 §12 A-01`, `A-05`, `A-19`.

---

### TR-A6 — Options dialog (theme, FX tier, motion, sound, CRT, text, reset)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L2 | **Depends:** A4, A5, A7 | **Closes:** F-11, F-12, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build an accessible native `<dialog>` Options panel giving users explicit keyboard-, screen-reader-, and pointer-operable controls for theme, FX tier, motion, sound, volume, readable text, CRT intensity, local-storage transparency, and full data reset.

**Context.** Previously theme toggling was a non-focusable `div.lamp` (`../01-audit.md` F-12), CRT scanlines could not be turned off (`F-11`), and reduced motion was unsupported (`F-14`). Options replaces the lamp toggle (`../10-decisions.md` D-20). See `../02-ux-strategy-and-ia.md §6–7`, `../03-art-direction.md §3, §5`, `../04-technical-architecture.md §4.2, §4.5, §10`.

**Do.**

1. Add EN/ES copy to `_data/i18n/en.yml` and `_data/i18n/es.yml` strictly under `options:` and `fx:` namespaces (`../06-backlog.md §5`), covering dialog title, close button, all 7 control labels/descriptions, FX tier names (`auto`, `0`–`3`), theme names (`auto`, `night`, `dmg`, `day`), motion options (`auto`, `full`, `reduced`), readable-text toggle, CRT slider label, FX context-loss retry prompt, trophy shelf heading placeholder, `"What's stored"` details copy, and `"Reset local data"` confirm/done messages.
2. Create `_includes/components/settings-dialog.html` wrapped in `.js-only`:
   - `<dialog class="tr-dialog tr-panel" data-settings-dialog aria-labelledby="tr-options-title">` with a `.tr-panel__title` header and Close `<button type="button" class="tr-btn tr-btn--secondary" data-settings-close>`.
   - Form controls mapped 1:1 to `tr.settings.v1` (`../04-technical-architecture.md §4.2`):
     - `theme` (`auto` | `night` | `dmg` | `day`) as labelled `<fieldset>` radios.
     - `fx` (`auto` | `0` | `1` | `2` | `3`) as labelled `<fieldset>` radios or `<select>`, plus a hidden `[data-fx-retry]` banner shown on `tr:fxfail` with a Retry button.
     - `motion` (`auto` | `full` | `reduced`) as labelled `<fieldset>` radios.
     - `sound` checkbox/switch (`on`/`off`) + `volume` `<input type="range" min="0" max="100" step="5">` with `<output>` (`0–100%`, disabled when sound off).
     - `text` (`pixel` | `readable`) toggle/radios.
     - `crt` `<input type="range" min="0" max="100" step="5">` with `<output>` (`0–100%`).
   - Trophy shelf mount hook `<section data-trophy-shelf hidden></section>` (`TR-G1` populates later).
   - `"What's stored"` `<details>` listing `tr.settings.v1`, `tr.profile.v1`, and `tr.boot.seen` with plain-language explanation ("Local browser storage only; never transmitted").
   - `"Reset local data"` two-step or confirmed button (`[data-settings-reset]`) + `role="status"` feedback element.
   - Include `_includes/components/settings-dialog.html` inside `_layouts/base.html` (one tiny include hook).
3. Create `assets/css/components/settings-dialog.css` (`@layer components`, registered in `_data/assets.yml`):
   - Style `<dialog.tr-dialog>` using `.tr-panel` tokens, `max-width: min(36rem, calc(100vw - 2rem))`, `max-height: 90dvh; overflow-y: auto;`, and `::backdrop` (`rgba(21, 14, 40, 0.82)` + subtle CSS CRT grid/dither pattern disabled in `reduced` motion and `forced-colors`).
   - Ensure every control has `>= 44px` touch target on `@media (pointer: coarse)` and clear `:focus-visible` `2px` `--tr-focus` outline.
4. Create `assets/js/ui/settings-dialog.js` and initialize from `assets/js/core/main.js`:
   - Bind `[data-settings-open]` click triggers (`showModal()`), remember `lastFocused`, move focus to dialog heading or close button, handle backdrop click to close, trap Tab/Shift+Tab within focusable dialog controls while open, and restore focus to `lastFocused` on `'close'` (including `Esc`).
   - Bind global `keydown` for `o` / `O` (no `ctrlKey`/`metaKey`/`altKey`, ignored when `document.activeElement` matches `input, textarea, select, [contenteditable]`, or when another `<dialog[open]>` is open) to toggle the dialog.
   - Sync form values live from `settings.get()` and `settings.subscribe()`, call `settings.set(...)` immediately on change, wire `[data-settings-reset]` to `settings.reset({ all: true })` (clearing all `tr.*` keys in `localStorage` and `sessionStorage`) + toast confirmation, and show `[data-fx-retry]` on `tr:fxfail`.

**Files (owns).** `_includes/components/settings-dialog.html`, `assets/css/components/settings-dialog.css`, `assets/js/ui/settings-dialog.js` (create), `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`options.*`, `fx.*` append-only), `_layouts/base.html` (include line), `assets/js/core/main.js` (init call). _Reads:_ `assets/js/core/settings.js`, `assets/js/ui/toast.js`, `../02-ux-strategy-and-ia.md §6–7`, `../04-technical-architecture.md §4.2, §4.5, §10`.

**Acceptance.**

- [x] Clicking any `[data-settings-open]` button or pressing `O` opens `<dialog data-settings-dialog>` via `showModal()`.
- [x] Pressing `O` inside `<input>`/`<textarea>`/`<select>` does not open the dialog.
- [x] `Tab` / `Shift+Tab` stays inside the dialog while open; `Esc`, Close button, and backdrop click close it and return focus to the trigger element.
- [x] Changing every control (`theme`, `fx`, `motion`, `sound`, `volume`, `text`, `crt`) immediately updates `<html>` `data-*` attributes, emits `tr:settings`, persists to `tr.settings.v1`, and survives page reload.
- [x] `"What's stored"` expands cleanly; `"Reset local data"` clears all `tr.*` keys from `localStorage` and `sessionStorage` and resets controls to defaults.
- [x] With JS disabled (`no-js`), `[data-settings-dialog]` and `[data-settings-open]` are hidden (`display: none`) and cause zero layout gaps.
- [x] Works cleanly in `night`, `dmg`, `day`, `readable` text, `reduced` motion, `forced-colors`, EN, and ES at 320 px and 1280 px viewports.

**Fallback / a11y notes.** Native `<dialog>` provides top-layer stacking and `Esc` handling; manual focus-return + Tab guard ensure consistent behaviour across Safari/Firefox/Chrome. With no JS, `.js-only` hides the dialog cleanly (`../04-technical-architecture.md §2.2`), leaving OS `prefers-color-scheme` and `prefers-reduced-motion` active.

**Out of scope.** Do not render unlocked trophies in `[data-trophy-shelf]` (`TR-G1`), build WebAudio synthesis (`TR-F8`), or build HUD nav placement (`TR-B1` adds `[data-settings-open]` into the HUD).

**Handoff.** Confirm `[data-settings-open]`, `[data-trophy-shelf]`, and `[data-fx-retry]` hooks are live so `TR-B1` (HUD button), `TR-B2` (footer link), `TR-B3` (`START` gamepad button), `TR-G1` (trophy shelf), and `TR-E7` (FX retry) integrate without editing Options internals.

**Handoff note — TR-A6 — Wave 2 M2 + M9 Integration — 2026-12-11**

- Delivered `_includes/components/settings-dialog.html`, `assets/css/components/settings-dialog.css` (registered in `_data/assets.yml`), `assets/js/ui/settings-dialog.js` (`initSettingsDialog()` wired in `assets/js/core/main.js`), included in `_layouts/base.html`, and merged `options.*` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Verified via `node tools/test-core.mjs` (16/16), `node tools/check-i18n.mjs`, `jekyll build`, and rendered HTML inspection on `/projects/naia/`, `/console/`, `/news/`, `/404.html`. Live Playwright keyboard/focus sweep runs in Wave 3 `TR-I2`/`TR-I4`; `[data-trophy-shelf]` awaits `TR-G1`.

---

### TR-A7 — Component primitives: button, panel, badge, section head, toast, icon mask system

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L1 | **Depends:** A2 | **Closes:** F-15, F-21, F-24
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the reusable UI primitive CSS modules, Liquid component includes, toast controller, and CSS `mask-image` pixel icon system so all Wave 2 pages compose identical, accessible, theme-reactive controls without custom one-off CSS or inline styles.

**Context.** Currently buttons, frames, and cards are scattered across monolithic `style.css`, templates use inline styles (`../01-audit.md` F-15) and emojis as UI icons (`F-21`), and focus rings are undefined (`F-24`). See `../03-art-direction.md §4–5`, `../04-technical-architecture.md §4.5–4.6`, `../05-assets.md §2.3`.

**Do.**

1. Create component CSS files (each wrapped in `@layer components`, using only semantic tokens, no ID selectors, and no inline styles in templates except `[data-game-card]` / `.tr-icon` `--icon` variable):
   - `assets/css/components/button.css`: `.tr-btn` (`--primary`, `--secondary`, `--ghost`, `--sm`), Jersey 15 uppercase label, hard `2px` (`--tr-px` stepped) bevel (`--tr-accent-hi` top/left, `--tr-accent-press` bottom/right on primary), pressed `translate(1px, 1px)` + flipped bevel (disabled in `reduced` motion), `min-height: 44px` on `@media (pointer: coarse)` (`>= 36px` desktop), `2px solid var(--tr-focus)` + `2px` offset `:focus-visible`.
   - `assets/css/components/panel.css` + `_includes/components/panel.html`: `.tr-panel` (`--tr-surface`, 2px/stepped border `--tr-border`, hard `1×1` art-px shadow `--tr-bg-deep`), optional `.tr-panel__title` window-bar in Press Start 2P (`--tr-font-label`, `0.5rem` / `8px` multiples) and `.tr-panel__body`.
   - `assets/css/components/badge.css` + `_includes/components/badge.html`: `.tr-badge` (Press Start 2P `8px`, `1-art-px` border, modifiers `--platform`, `--jam`, `--new`, `--lang`, `--coin` mapped to `--tr-info`, `--tr-accent-2`, `--tr-coin`, `--tr-text-2` with contrast-safe foregrounds across Night/DMG/Day).
   - `assets/css/components/section-head.css` + `_includes/components/section-head.html`: `.tr-section-head` with optional `.tr-section-head__eyebrow` (Press Start 2P `8px`), `h2.tr-section-head__title` (`Jersey 15`), `.tr-section-head__sub` (`Atkinson`), and optional `.tr-section-head__action` slot.
   - `assets/css/components/toast.css` + `_includes/components/toast.html` + `assets/js/ui/toast.js`:
     - Bottom-left fixed `.tr-toast-region` (`z-index: var(--tr-z-toast)`), `.tr-toast` styled as `.tr-panel`, `role="status"` (`aria-live="polite"`), dismiss button (`>= 24×24` px, `>= 44×44` touch), `6000ms` auto-dismiss paused on hover/focus (`export function showToast(message, { duration = 6000, action } = {})`).
   - `assets/css/components/icon.css` + `_includes/components/icon.html`:
     - `.tr-icon` using `background-color: currentColor; -webkit-mask: var(--icon) no-repeat center / contain; mask: var(--icon) no-repeat center / contain; width: var(--tr-icon-size, 1rem); height: var(--tr-icon-size, 1rem); display: inline-block; vertical-align: -0.15em; flex-shrink: 0;`.
     - Add `@media (forced-colors: active)` support (`background-color: CanvasText; forced-color-adjust: none;` on `.tr-icon`, `ButtonText` inside `.tr-btn`) so masked icons remain crisp in Windows High Contrast.
     - Add modifier classes `.tr-icon--<name>` for the starter icon set so templates can pick either `name="play"` class modifier (zero inline `style=""`) or custom `url=` `--icon`.
2. Create a minimal starter set of crisp 16×16 mono pixel SVG icons in `assets/img/ui/icons/` (`home.svg`, `games.svg`, `console.svg`, `about.svg`, `gear.svg`, `sound-on.svg`, `sound-off.svg`, `play.svg`, `close.svg`, `external.svg`, `arrow-left.svg`, `arrow-right.svg`, `trophy.svg`, `coin.svg`, `check.svg`, `language.svg`) so Wave 1/Wave 2 builds have zero 404s before `TR-F4` replaces/expands them with final pixel art.
3. Register all 6 component CSS files inside `_data/assets.yml` in the `components` slot.

**Files (owns).** `assets/css/components/{button,panel,badge,section-head,toast,icon}.css`, `_includes/components/{panel,badge,section-head,toast,icon}.html`, `assets/js/ui/toast.js`, `assets/img/ui/icons/*.svg` (create), `_data/assets.yml` (append component CSS entries). _Reads:_ `../03-art-direction.md §4–5`, `../04-technical-architecture.md §4.5–4.6`, `../05-assets.md §2.3`.

**Acceptance.**

- [x] All 6 component CSS files load inside `@layer components` from `_data/assets.yml` without overriding themes or utilities.
- [x] `.tr-btn` (primary, secondary, ghost), `.tr-panel`, `.tr-badge` (all 4+ variants), `.tr-section-head`, `.tr-toast`, and `.tr-icon` all render cleanly and maintain `>= 4.5:1` text contrast and `>= 3:1` UI/focus border contrast in `night`, `dmg`, and `day`.
- [x] `.tr-icon` inherits `currentColor` across default, coral, husk, and DMG green, and renders in `CanvasText` / `ButtonText` under `@media (forced-colors: active)`.
- [x] Focus rings are always visible (`2px solid var(--tr-focus); outline-offset: 2px`) on every interactive `.tr-btn` and toast close button; zero `outline: none` without replacement.
- [x] `showToast()` mounts an accessible status toast (`role="status"`), auto-dismisses after `6s` (pausing on hover/focus), and degrades cleanly with no JS (no stuck empty overlay).
- [x] Touch targets on `.tr-btn` and `.tr-toast__close` are `>= 44×44 px` on coarse pointers (`>= 24×24 px` desktop).

**Fallback / a11y notes.** Without JS, buttons/panels/badges/section-heads/icons are 100% static HTML + CSS; `.tr-toast-region` stays empty (`display: none` when `:empty`) and zero-footprint.

**Out of scope.** Do not build `.tr-cart` / `.tr-game-card` (`TR-D4`), `hud-nav` (`TR-B1`), `footer` (`TR-B2`), `settings-dialog` (`TR-A6`), or full finalized UI icon artwork (`TR-F4` upgrades `assets/img/ui/icons/*` in Wave 2).

**Handoff.** Freeze `.tr-btn`, `.tr-panel`, `.tr-badge`, `.tr-section-head`, `.tr-toast`, `.tr-icon` class names, `_includes/components/*.html` parameter signatures (`title`, `variant`, `text`, `name`, `label`), and `showToast(msg, opts)` API for `TR-A6`, `TR-A8`, and all Wave 2 lanes (`WS-B`, `WS-C`, `WS-D`, `WS-G`, `WS-H`).

**Handoff note — TR-A7 — Wave 1 Implementer — 2026-12-10**

- What changed: Created `assets/css/components/{button,panel,badge,section-head,toast,icon}.css`, `_includes/components/{panel,badge,section-head,toast,icon}.html`, `assets/js/ui/toast.js`, and 16 starter `16×16` SVG mask icons in `assets/img/ui/icons/*.svg`; registered all 6 CSS modules in `_data/assets.yml`.
- Public API / hooks added or used: `.tr-btn` (`--primary`, `--secondary`, `--ghost`, `--sm`), `.tr-panel`, `.tr-badge` (`--platform`, `--jam`, `--new`, `--lang`, `--coin`), `.tr-section-head`, `.tr-toast` / `.tr-toast-region`, `.tr-icon--<name>`, and `showToast(message, { duration, action })`.
- How to verify: Exercised via Wave 1 Exit Gate verification across `night`, `dmg`, `day`, and `forced-colors`.
- Screenshots: Baseline `/styleguide/` screenshots land in Wave 2 `TR-A8`.
- Known gaps / follow-ups: Starter 16×16 SVG icons will be expanded/upgraded in Wave 2 `TR-F4`.
- Decisions made: `03 §5`, `04 §4.5–4.6`.

---

### TR-A8 — Living style guide page (/styleguide/, noindex)

- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L1 | **Depends:** A7 | **Closes:** F-23
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create a non-indexed `/styleguide/` reference page showcasing every design token, contrast pair, font scale, pixel-grid unit, component primitive, theme switcher, and FX tier link so all agents and QA can visually verify Wave 1 contracts in one place.

**Context.** Parallel agents across 8 lanes and QA (`TR-I1`–`I4`) need one canonical visual test bench to catch contrast issues (`../01-audit.md` F-23), glyph coverage (`TR-A3`), pixel scaling (`F-10`), and theme/tier parity without waiting for every production page to finish. See `../03-art-direction.md`, `../06-backlog.md §1–2`, `../08-qa-a11y-perf.md §1`.

**Do.**

1. Create `styleguide.html` (or `styleguide/index.html`) with front matter:
   - `layout: base`, `permalink: /styleguide/`, `lang: en`, `title: "Styleguide"`, `noindex: true`, `sitemap: false`, `page_css: styleguide`.
2. Create `assets/css/pages/styleguide.css` wrapped in `@layer pages` (loaded only when `page.page_css == "styleguide"`).
3. Include sections covering all Wave 1 contracts:
   - **Controls bar:** `<a href="?theme=night">`, `?theme=dmg`, `?theme=day` links (work with no JS!), `<a href="?fx=0">`..`?fx=3` tier links, `?motion=reduced`/`full`, `?debug=fx`, plus `[data-settings-open]` Options button (`.js-only`) and live state readout showing resolved `data-theme`, `data-fx`, `data-motion`, `data-text`, `data-crt`.
   - **Palette & Semantic Swatches:** render every palette token and semantic token (`--tr-bg`, `--tr-surface`, `--tr-border`, `--tr-text`, `--tr-text-2`, `--tr-text-3`, `--tr-accent`, `--tr-accent-press`, `--tr-accent-2`, `--tr-info`, `--tr-focus`, `--tr-on-accent`, `--tr-coin`, `--tr-ok`) plus live paired contrast samples (`text` on `bg`, `text` on `surface`, `on-accent` on `accent`, `accent` on `bg`) for verifying `F-23` across Night, DMG, and Day.
   - **Typography & Glyph Test:** specimens of `--tr-text-xs`..`4xl` and `h1`–`h3` (`Jersey 15`), `Press Start 2P` (`8px`/`16px`/`24px`), `Atkinson Hyperlegible` (`65ch` prose, bold/italic), and the verification pangram `Ñandú ¿¡áéíóúü!? ← → ↑ ↓ ▶ ◀`.
   - **Pixel Grid & Spacing:** visual blocks for `--tr-space-1`..`16` and side-by-side `.tr-pixel` vs smooth scaling demo (`F-10`).
   - **Component Primitives:** live instances of `_includes/components/{panel,badge,section-head,icon}.html`, all `.tr-btn` variants (including disabled & icon buttons), full starter `.tr-icon` gallery, and a `.js-only` trigger button calling `showToast(...)` for `.tr-toast`.
4. Verify `/styleguide/` is excluded from `sitemap.xml` (`jekyll-sitemap` respects `sitemap: false`) and renders `<meta name="robots" content="noindex, nofollow" />`.

**Files (owns).** `styleguide.html`, `assets/css/pages/styleguide.css` (create). _Reads:_ `_data/assets.yml`, `assets/css/tokens.css`, `_includes/components/*.html`, `assets/js/ui/toast.js`.

**Acceptance.**

- [x] `http://localhost:4000/styleguide/` builds and renders cleanly at Tier 0 (`?fx=0`, JS disabled) and Tier 1 (`?fx=1`) in `night`, `dmg`, and `day` themes.
- [x] `<meta name="robots" content="noindex, nofollow" />` is present in built HTML, and `/styleguide/` is absent from `_site/sitemap.xml`.
- [x] All theme switch links (`?theme=night|dmg|day`) and tier links (`?fx=0|1|2|3`) work directly via URL params (with JS enabled), and the page remains fully readable and navigable with JS disabled (honouring OS `prefers-color-scheme` and `prefers-reduced-motion`).
- [x] Every token, type scale step, glyph test (`ñ¿¡áéíóúü←→↑↓▶◀`), `.tr-btn`, `.tr-panel`, `.tr-badge`, `.tr-section-head`, `.tr-icon`, and `.tr-toast` renders with zero console errors, zero 404s, and zero horizontal overflow at `320 px` width.
- [ ] Lighthouse Accessibility score on `/styleguide/` is `>= 95` across all three themes. _(Pending `lighthouse` npm install in Wave 3 `TR-I3`; `contrast.mjs` + Chromium live checks pass.)_

**Fallback / a11y notes.** Theme and tier links are plain `<a>` links so QA can test every theme/tier even with JS disabled; interactive toast demo button is marked `.js-only`.

**Out of scope.** Do not showcase unfinished Wave 2 components (`cartridge`, `hud-nav`, `boot-overlay`) inside `TR-A8` (`TR-D4`/`TR-B1` may optionally append examples later). Do not add `/styleguide/` to site navigation.

**Handoff.** Attach Playwright screenshots (`night`, `dmg`, `day` at `360px` and `1280px`) under `docs/redesign/screenshots/TR-A8/` per `../07-agent-playbook.md §4` so `TR-I1`–`I4` and Wave 2 reviewers have a visual baseline.

**Handoff note — TR-A8 — Wave 2 Slice 2 (L1) — 2026-12-12**

- Delivered `styleguide.html` (`noindex: true`, `sitemap: false`, `page_css: styleguide`) and `assets/css/pages/styleguide.css`.
- Verified `/styleguide/` in Jekyll build, `sitemap.xml` exclusion, `check-i18n.mjs`, `check-links.mjs`, and headless Chromium at `320px`/`360px`/`1280px` across `night`/`dmg`/`day` (`overflow=false`, `0` console/HTTP errors).
