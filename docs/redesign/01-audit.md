# 01 — Audit of the Current Site (baseline, 2026-12-09)

> Purpose: record _why_ we are redesigning, with evidence, so later agents don't re-litigate it and QA can verify each finding was closed.
> Each finding has an ID (`F-xx`) that backlog issues reference in their "Closes" line.

Scope audited: repo at commit `cc85cd5` (+ remote `2a67770`, which only adds `assets/splash/`), the live structure of `https://tamalrosita.itch.io/` (scraped 2026-12-09), and the new EmulationStation splash assets.

## 1. What exists today

| Area     | Current state                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Stack    | Jekyll via `github-pages` gem, deployed by pushing to `main`. No Node, no bundler. Docker dev env.                                |
| Pages    | `/` (home), `/projects/` (list), `/projects/:slug/`, `/about`, plus `/es/…` mirrors. No 404, no feed, no sitemap config.          |
| Metaphor | A "room": beige wall with checker texture, two hanging lamps (click = dark mode), 3 console icons, a floor with social buttons.   |
| Style    | One `style.css` (1473 lines / 32 KB), one `main.js` (61 lines). Press Start 2P everywhere, CRT scanline overlay on every page.    |
| Content  | 4 games on-site (NAIA, El Tesoro de Boturini, Super Penguin Rescue 64, Dani: Mi Verdad E0), 4 team members, 1 collaboration list. |
| i18n     | `_data/i18n/{en,es}.yml` + duplicated page files (`es/…`) + duplicated game files (`es-*.md`).                                    |

## 2. Findings

### 2.1 Structure & UX

| ID   | Finding                                                                                                                                                                                                                           | Evidence                                                     | Severity                        |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------- |
| F-01 | **Home gives no reason to engage.** Only a title, three engine icons and social links. No statement of what the studio makes, no featured game, no primary call-to-action. Icons link to `/projects/#anchor` with no label.       | `_layouts/home.html`, `_includes/home_categories.html`       | Critical                        |
| F-02 | **Catalog gap.** Site shows 4 games; the itch.io profile lists **21** _(owner clarified in D-11: top 15 are Tamal Rosita games; bottom 6 are external studio recommendations)_. A visitor sees a fraction of the studio's output. | itch.io scrape vs `_projects/`                               | Critical                        |
| F-03 | **Organised by engine, not by player intent.** Projects are grouped GameBoy / Godot / VRM. Players care about platform feel, genre, "can I play it now in the browser", jam vs. full game.                                        | `_data/categories.yml`, `_layouts/projects.html`             | High                            |
| F-04 | **No returning-visitor hook.** Nothing changes between visits: no news/devlog, no "new since last visit", no persistence of any kind except a theme flag.                                                                         | whole site                                                   | Critical (stated business goal) |
| F-05 | **Language switch is string-concatenation** (`/es` + current URL). It breaks if a translation is missing or slugs differ; translated games are separate files with no shared key.                                                 | `_includes/nav.html`, `_projects/es-*.md`                    | High                            |
| F-06 | **Custom-console project (Raspberry Pi / EmulationStation) is invisible** on the site although it is the studio's most distinctive story.                                                                                         | grep: no mention                                             | High                            |
| F-07 | No 404 page, no `hreflang`, no sitemap/feed plugins listed, OG image is a square logo with `summary_large_image`, manifest `theme_color` is white (clashes with any dark UI).                                                     | `_includes/head.html`, `_config.yml`, `manifest.webmanifest` | Medium                          |

### 2.2 Visual design & interaction

| ID   | Finding                                                                                                                                                                                                                                   | Evidence                                             | Severity                 |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------ |
| F-08 | **Brand mismatch.** Site default is a light beige "room"; itch.io profile, boot splash, loading splash and EmulationStation theme are all deep-purple night / synthwave grid / CRT. The studio currently looks like two different brands. | `style.css :root`, itch theme CSS, `assets/splash/*` | High                     |
| F-09 | **Body copy set in Press Start 2P** at `clamp(1rem, 2.5vw, 1.4rem)` with `line-height:1.8`. Illegible for paragraphs, worse in Spanish (longer strings).                                                                                  | `style.css` L77–82                                   | High                     |
| F-10 | **`image-rendering: pixelated` on `body`** is inherited by _every_ image, including the painterly (non-pixel) mascot logo, producing blocky aliasing when it is downscaled.                                                               | `style.css` L84–90                                   | Medium                   |
| F-11 | **CRT scanlines are forced on top of all content** (`z-index: 999`) for all users, always, with no way to turn them off; reduces text legibility and cannot be disabled by users who need it.                                             | `.scanlines`, `default.html`                         | High                     |
| F-12 | **Theme toggle is a decorative lamp** (`div`, `aria-hidden`, not focusable, no label). Undiscoverable and keyboard/screen-reader inaccessible.                                                                                            | `_includes/lamps.html`, `main.js`                    | High                     |
| F-13 | **Flash of wrong theme (FOUC):** saved theme is applied at the end of `<body>` by `main.js`, after first paint.                                                                                                                           | `main.js` L7–11                                      | Medium                   |
| F-14 | No `prefers-reduced-motion`, no `prefers-color-scheme`, no `forced-colors` handling anywhere.                                                                                                                                             | `grep prefers- style.css main.js` → 0 hits           | High                     |
| F-15 | Monolithic CSS: 1473 lines, two separate `@media (max-width:600px)` blocks, inline styles in templates (`projects_grid.html`), no tokens layer. Hard for parallel agents to edit safely.                                                  | `style.css`, `_includes/projects_grid.html`          | Medium (maintainability) |

### 2.3 Performance & assets

| ID   | Finding                                                                                                                                                                                                                          | Evidence                   | Severity             |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------- |
| F-16 | **Home page transfers ≈ 3 MB of images for 4 visual elements.** `tamal-rosita-logo.png` is 790 KB (shown ≈ 40 px tall in nav), `vrm-icon.png` 814 KB, `godot-icon.png` 789 KB, `console-gameboy.png` 398 KB — all 1024×1024 PNG. | `ls -la assets/`           | High                 |
| F-17 | Logo files are duplicated in `assets/` and `assets/logo/` (≈ 1.4 MB each copy).                                                                                                                                                  | file listing               | Low                  |
| F-18 | **Source art would be published.** The new `assets/splash/` contains two ~7 MB `.kra` files and 2–2.7 MB PNGs/MP4. Jekyll publishes everything under `assets/` unless excluded.                                                  | remote `2a67770` file list | High                 |
| F-19 | Fonts load from Google Fonts (third-party, render-blocking CSS, privacy implication).                                                                                                                                            | `_includes/head.html`      | Medium               |
| F-20 | Google Analytics loads unconditionally (no consent layer). Owner decision needed (see `10-decisions.md` D-09).                                                                                                                   | `_includes/analytics.html` | Medium (legal/trust) |

### 2.4 Accessibility (to be measured in Wave 3, suspected)

| ID   | Suspected issue                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- |
| F-21 | Emoji used as icons on About page (`🎮🎨🎵📖`) – inconsistent rendering, not part of the art style.                             |
| F-22 | Cartridge `alt` text is generic (`"<title> Cover Art"`); decorative frames duplicate labels.                                    |
| F-23 | Contrast of `--text-subtitle` / card text on light and dark themes has not been verified.                                       |
| F-24 | Cartridge cards are wrapped in `<a>` with nested block elements and `aria-label` on a `div`; focus ring styling is not defined. |

## 3. What is already good (keep)

- Cartridge-as-card idea, per-console cartridge shells (GameBoy / N64 / TV). Keep and upgrade (workstream D4).
- Modular Jekyll data/i18n refactor (`cc85cd5`): content lives in `_data/` and `_projects/`. We build on this, not around it.
- Pixel-art attitude, "Experimental Games for Weird Souls" tagline.
- Dockerised local dev, zero-CI deploy via GitHub Pages. We keep deployment simple.
- Bilingual EN/ES from day one — a real differentiator for the audience (Latin American indie scene).

## 4. Baseline measurements still to take (owner/QA)

| Metric                                                                                                  | How                   | Why                                         |
| ------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------- |
| GA4: users, engagement time, pages/session, returning-user %, outbound clicks to itch.io (last 90 days) | Export from GA4       | Baseline for success metrics in `README.md` |
| Lighthouse mobile (Perf/A11y/SEO/Best-Practices) for `/`, `/projects/`, `/projects/naia/`, `/about`     | `npx lighthouse`      | Pre/post comparison (issue TR-I1)           |
| Page weight & LCP for `/`                                                                               | DevTools / Lighthouse | Quantify F-16                               |
