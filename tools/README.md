# Tamal Rosita — Dev Tools & Local Preview

Dev-only scripts and dependencies live in `tools/`. This directory is excluded from Jekyll builds (`_config.yml`) and Docker images (`.dockerignore`), so nothing here is ever deployed to GitHub Pages.

## 1. Node Tooling Setup

All verification dependencies (`js-yaml`, `sharp`, `playwright`, `@axe-core/playwright`, and `lighthouse`) are tracked as `devDependencies` in `tools/package.json`:

```bash
npm --prefix tools install
npx --prefix tools playwright install chromium
```

- Zero-dependency / offline-safe scripts (`serve-site.mjs`, `check-links.mjs`, `check-assets.mjs`, `backlog-stats.mjs`, `check-i18n.mjs`, `validate-games.mjs`, `contrast.mjs`, `test-core.mjs`, `test-fx.mjs`) require only Node stdlib (`>= 20`) plus `js-yaml` and `sharp`.
- Browser QA scripts (`test-a11y.mjs`, `test-lh.mjs`, `test-visual.mjs`) use `playwright`, `@axe-core/playwright`, `lighthouse`, and `sharp` (for pixel diffing, so `pixelmatch`/`pngjs` are not needed) along with the Playwright Chromium binary cached under `~/.cache/ms-playwright/`. If any dependency is missing, they print install instructions and exit cleanly without breaking the rest of the suite.

## 2. Verification Scripts & CLI Flags

Run via `npm --prefix tools run <script>` or directly from repo root with `node tools/<script>.mjs`:

| Script                 | Command                                  | Key Flags                                                                           | Pass Criteria / Thresholds                                                                                                                                                                                                                 |
| ---------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --- | -------------------------------------------------------------------------------- | --- | ----------------------------------------- |
| **Build site**         | `npm --prefix tools run build:site`      | –                                                                                   | Jekyll build exits `0` with 0 Liquid/build errors                                                                                                                                                                                          |
| **Static server**      | `node tools/serve-site.mjs`              | `--dir <path>` (`_site`), `--port <n>` (`4173`), `--host <h>`, `--no-gzip`          | Serves built site with gzip + HTTP Range + `404.html` handling                                                                                                                                                                             |
| **Link checker**       | `node tools/check-links.mjs`             | `--dir <path>` (`_site`), `--external`, `--strict-external`                         | 0 broken internal `<a>`/`<link>`/`<img>`/`<script>`/`<video>` targets, 0 broken `#id` anchors, 0 missing `/assets/` or `canonical`/`hreflang` targets (strips `https://tamalrosita.com` & `http://tamalrosita.com`)                        |
| **Asset hygiene**      | `node tools/check-assets.mjs`            | `--site-dir <path>` (optional)                                                      | 0 `.kra`/`.psd`/`.aseprite` in `assets/` or `<site-dir>/assets/`; `assets/video/*` `<= 600 KB`; `assets/downloads/tamal-rosita-press-kit.zip` `<= 5 MB`; `assets/vendor/three/*` allowlisted (`<= 200 KB` gz); all other files `<= 250 KB` |
| **Backlog stats**      | `node tools/backlog-stats.mjs`           | `--file <path>`                                                                     | Parses `docs/99-archive/v0.4-redesign/06-backlog.md §2`, verifies `P0=44, P1=18, P2=6, total=68`, status breakdown, and summary line parity                                                                                                                |
| **i18n parity**        | `node tools/check-i18n.mjs`              | –                                                                                   | 14 namespaces EN/ES parity, matching `{tokens}`, and `ref` page pairing                                                                                                                                                                    |
| **Game catalog**       | `node tools/validate-games.mjs`          | –                                                                                   | 30 `_projects/*.md` schema, `description <= 140` chars, 15 EN/ES `ref` pairs, cover existence                                                                                                                                              |
| **Image manifest**     | `node tools/optimize-images.mjs --check` | `--check`                                                                           | All `tools/assets.manifest.json` outputs exist with expected dimensions and byte budgets                                                                                                                                                   |
| **Palette contrast**   | `node tools/contrast.mjs`                | –                                                                                   | WCAG AA contrast across `night`, `dmg`, `day` palettes                                                                                                                                                                                     |
| **Core JS unit tests** | `node tools/test-core.mjs`               | –                                                                                   | Boot script, settings store, capabilities, and FX loader unit tests pass                                                                                                                                                                   |
| **Accessibility**      | `node tools/test-a11y.mjs`               | `--dir <path>` (`_site`), `--out <json>`, `--strict-routes`                         | `@axe-core/playwright` WCAG 2.2 AA across routes × `night                                                                                                                                                                                  | dmg | day`× EN/ES: 0 serious/critical violations; writes`tools/reports/a11y.{json,md}` |
| **Lighthouse**         | `node tools/test-lh.mjs`                 | `--dir <path>` (`_site`), `--runs <n>` (`3`), `--form-factor mobile\|desktop\|both` | `04 §9` budgets: Accessibility `>= 95`, Perf `>= 90`, LCP `<= 2.0 s`, CLS `<= 0.05`, Tier 0/1 transfer `<= 250 KB`, 0 third-party requests on first paint                                                                                  |
| **Visual regression**  | `node tools/test-visual.mjs`             | `--dir <path>` (`_site`), `--update-baseline`, `--diff`, `--threshold <pct>` (`2`)  | Chromium `--use-gl=swiftshader` at `360x740`, `768x1024`, `1280x800`, `1920x1080` × `night                                                                                                                                                 | dmg | day`×`?fx=0                                                                      | 1   | 2&debug=fx&t=0`; `sharp`pixel diff`<= 2%` |

## 3. Native Jekyll Build & Live Preview (Ruby 3.4+)

If Ruby and Bundler are installed natively on the host with gems vendored under `vendor/bundle`:

```bash
# Install / update bundled gems (includes erb, webrick, csv for Ruby 3.4+)
BUNDLE_PATH=vendor/bundle bundle install

# Clean one-shot build check
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/tr-verify-site

# Local live-reload server (http://localhost:4000)
BUNDLE_PATH=vendor/bundle bundle exec jekyll serve --livereload
```

## 4. Docker Preview Workflow

Alternatively, run Jekyll inside Docker (`Dockerfile` + `docker-compose.yml`):

```bash
# Live-reload dev server at http://localhost:4000 (livereload on port 35729)
docker compose up

# Rebuild image if Gemfile or Dockerfile changes
docker compose up --build

# Clean one-shot build check
docker compose run --rm jekyll bundle exec jekyll build --destination /tmp/_site
```

> **Artix Linux (runit) note:** The runit service name for Docker is `docker` (not `dockerd`):
>
> ```bash
> sudo sv status docker
> sudo sv up docker
> ```
>
> Ensure your user belongs to the `docker` group (`sudo usermod -aG docker "$USER"`) if `/var/run/docker.sock` permission is denied.
