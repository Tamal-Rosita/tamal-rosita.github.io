# Tamal Rosita Website (v0.4.0 — Tamal Station / Night Arcade)

Official website for **Tamal Rosita**, built with **Jekyll** and hosted on **GitHub Pages** (`tamalrosita.com`).

## Highlights

- **Boot into the Tamal Station** aesthetic with 3 themes (**Night Arcade**, **Game Boy DMG**, **Daylight**) resolved pre-paint.
- **Tiered progressive enhancement (`0–3`):** full static HTML/CSS baseline (`Tier 0`), Canvas-2D/CSS fallback (`Tier 1`), lazy-loaded vendored `three.js` WebGL2 hero, 3D cartridge carousel, CRT shader, and sub-page Bayer dither (`Tier 2`), plus separable bloom & 2× scale (`Tier 3`).
- **Bilingual EN/ES (`ref:` pairing):** `/`, `/projects/`, `/console/`, `/about`, `/news/`, `/press/`, `/404.html`, and `/es/*` mirrors with self-hosted fonts (`Jersey 15`, `Press Start 2P`, `Atkinson Hyperlegible`).
- **Engagement & privacy:** consent-gated deferred GA4 (`tr.consent.v1`), local-only profile & 7 trophies (`tr.profile.v1`), Konami code / `?` cheat sheet, welcome-back toast & `NEW` badges, and full keyboard/gamepad navigation.

## Where Content Lives (Single Source of Truth)

| What you want to edit                          | File                                                |
| ---------------------------------------------- | --------------------------------------------------- |
| Games / projects (15 EN/ES `ref` pairs)        | `_projects/*.md` (`layout: game`)                   |
| News / devlog + Atom feed (`/feed.xml`)        | `_data/news.yml`                                    |
| Jam timeline                                   | `_data/jams.yml`                                    |
| Team members                                   | `_data/team.yml`                                    |
| Artistic collaborations                        | `_data/collaborations.yml`                          |
| Tamal Station console specs & roadmap          | `_data/console.yml`                                 |
| Studio social links                            | `_data/socials.yml`                                 |
| Trophies metadata (7 trophies)                 | `_data/trophies.yml`                                |
| UI text & translations (14+ namespaces)        | `_data/i18n/en.yml` and `_data/i18n/es.yml`         |
| Ordered CSS & font preload manifest            | `_data/assets.yml`                                  |
| Optimized images, sprites, OG cards, press kit | `assets/img/`, `assets/video/`, `assets/downloads/` |
| Site URL, GA ID, plugins & excludes            | `_config.yml`                                       |

For full contributor workflows (adding games, themes, shaders, assets, OG cards, and troubleshooting), see [docs/01-guides/01-developer-guide.md](docs/01-guides/01-developer-guide.md) (or browse the [docs/ index](docs/README.md)). For the `95/100` mobile performance & transfer-budget goal, artist briefs, cartridge redesign plan, and `v0.4.0 → v1.0.0` roadmap, see [docs/03-planning/01-roadmap-v0.4-to-v1.0.md](docs/03-planning/01-roadmap-v0.4-to-v1.0.md).

## Local Development

### With Docker

```bash
docker compose up
```

Open [http://localhost:4000](http://localhost:4000) in your browser. Changes reload automatically. Rebuild only when `Dockerfile` or `Gemfile` changes:

```bash
docker compose up --build
```

### With local Ruby & Bundler

```bash
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/tr-verify-site
```

## Quality & QA Commands (dev-only under `tools/`)

```bash
node tools/test-core.mjs
node tools/test-fx.mjs
node tools/test-sfx.mjs
node tools/test-trophies.mjs
node tools/test-gamepad.mjs
node tools/test-wave3.mjs
node tools/contrast.mjs
node tools/optimize-images.mjs --check
node tools/check-i18n.mjs
node tools/validate-games.mjs
node tools/backlog-stats.mjs
node tools/check-assets.mjs --site-dir /tmp/tr-verify-site
node tools/check-links.mjs --dir /tmp/tr-verify-site
node tools/test-a11y.mjs --dir /tmp/tr-verify-site
node tools/test-lh.mjs --dir /tmp/tr-verify-site --runs 3 --form-factor both
node tools/test-visual.mjs --dir /tmp/tr-verify-site
node tools/make-og.mjs --write-frontmatter
```

## Deployment

GitHub Pages deploys natively from the configured branch (`main` after release PR cutover, or `redesign` for staging preview) with zero CI build step. Dev files (`tools/`, `node_modules/`, `docs/`, `_source/`, `vendor/`) are excluded in `_config.yml`.
