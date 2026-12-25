# 06 — Backlog, Waves & Ownership

> This file is the **single source of truth for issue IDs, priorities, sizes and dependencies**. Detailed specs (Do / Files / Acceptance) live in `issues/WS-*.md`.
> Status is tracked in the **Status** column here (agents update it when they start/finish — one line change, low conflict risk).

Dependency notation: the table uses short IDs (`A1`); issue files write the same IDs with the `TR-` prefix (`TR-A1`). Decision IDs (`D-09`) are non-blocking: the default in `10-decisions.md` applies if unanswered. "soft" = can start with a stub.

Legend — **P0** = needed for a coherent launch (MVP); **P1** = polish that makes it special; **P2** = stretch.
**Size** (agent-minutes of focused work): **S** ≈ 15–25 · **M** ≈ 30–50 · **L** ≈ 60–90.
**Status:** `todo` · `wip` · `review` · `done` · `blocked`.

## 1. Waves

```mermaid
flowchart LR
  W0["Wave 0<br/>Owner prerequisites<br/>(~10 min)"] --> W1["Wave 1<br/>Foundation & contracts<br/>(~50 min, 3 lanes)"]
  W1 --> W2["Wave 2<br/>Build-out<br/>(~75 min, 8 lanes in parallel)"]
  W2 --> W3["Wave 3<br/>Integrate, harden, cut over<br/>(~40 min, 3 lanes)"]
```

| Wave  | Goal                                                                                                                            | Exit criteria (gate)                                                                                                                                                                                                        |
| ----- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0** | Owner pulls remote, answers blocking decisions, provides/approves raw assets                                                    | `git pull` done; D-01…D-26 resolved; branch `redesign` exists; 15 covers in `_source/covers/` (**Done 2026-12-10**)                                                                                                         |
| **1** | Contracts exist: tokens, layers, themes, fonts, settings, tier detection, base layout, primitives, data model, optimised assets | Site builds with new base layout; `?fx=0..3`, `?theme=` work; style guide shows all primitives; no console errors; Lighthouse Perf ≥ 90 on an empty page (**Done 2026-12-10**; `/styleguide/` page lands in Wave 2 `TR-A8`) |
| **2** | All pages & features built against the contracts, in parallel                                                                   | Each issue's acceptance checklist ticked; each page works at Tier 0 **and** Tier 1; Tier 2 FX behind flag works                                                                                                             |
| **3** | Integrate, fallback matrix, perf, a11y, docs, cutover                                                                           | `08-qa-a11y-perf.md` all green; placeholders audit clean; legacy files removed; PR merged to `main`                                                                                                                         |

Time estimate: **P0 ≈ 2 h wall-clock** with ~6 parallel lanes; **P0+P1 ≈ 2 h 45 min** with 8 lanes.

## 2. Master issue table

| ID                                                                | Title                                                                                       | P   | Size | Wave        | Depends on                 | Lane | Status  |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --- | ---- | ----------- | -------------------------- | ---- | ------- |
| **WS-A Foundation** (`issues/WS-A-foundation.md`)                 |
| TR-A1                                                             | Repo hygiene: branch, pull splash assets, move sources, config, tools scaffold              | P0  | S    | 1           | –                          | L1   | done    |
| TR-A2                                                             | CSS architecture: layers, reset, tokens, themes, asset loader                               | P0  | M    | 1           | A1                         | L1   | done    |
| TR-A3                                                             | Self-hosted, subsetted fonts                                                                | P0  | S    | 1           | A1                         | L1   | done    |
| TR-A4                                                             | Pre-paint boot script, settings store, theme system, capability detection                   | P0  | M    | 1           | A1                         | L2   | done    |
| TR-A5                                                             | Base layout, head partials, skip link, JS entry, FX loader stub                             | P0  | M    | 1           | A2, A3, A4                 | L2   | done    |
| TR-A6                                                             | Options dialog (theme, FX tier, motion, sound, CRT, text, reset)                            | P0  | M    | 2           | A4, A5, A7                 | L2   | done    |
| TR-A7                                                             | Component primitives: button, panel, badge, section head, toast, icon mask system           | P0  | M    | 1           | A2                         | L1   | done    |
| TR-A8                                                             | Living style guide page (`/styleguide/`, noindex)                                           | P1  | S    | 2           | A7                         | L1   | done    |
| **WS-B Layout & Navigation** (`issues/WS-B-layout-navigation.md`) |
| TR-B1                                                             | HUD nav + mobile bottom tabs + ref-based language switch                                    | P0  | M    | 2           | A5, A7, H2                 | L4   | done    |
| TR-B2                                                             | Footer "Insert coin" + social links                                                         | P0  | S    | 2           | A7                         | L1   | done    |
| TR-B3                                                             | Button-hint bar + gamepad/keyboard navigation                                               | P1  | M    | 2           | B1, C3                     | L7   | done    |
| TR-B4                                                             | Page transitions & scroll reveals (View Transitions + CSS)                                  | P1  | S    | 2           | A5                         | L1   | done    |
| TR-B5                                                             | 404 "GAME OVER" page                                                                        | P0  | S    | 2           | A5, A7                     | L7   | done    |
| TR-B6                                                             | SEO & meta: hreflang, OG/Twitter, sitemap, feed, manifest, robots                           | P0  | S    | 2           | A5, H2                     | L1   | done    |
| **WS-C Home** (`issues/WS-C-home.md`)                             |
| TR-C1                                                             | Boot overlay (first visit per session)                                                      | P1  | M    | 2           | A4, A5, F2                 | L4   | done    |
| TR-C2                                                             | Hero / title screen (Tier 0–1 version)                                                      | P0  | M    | 2           | A5, A7, F2, F5             | L4   | done    |
| TR-C3                                                             | Game Select carousel (DOM + JS, keyboard/touch/pad)                                         | P0  | L    | 2           | D1, D4, A5                 | L4   | done    |
| TR-C4                                                             | "What's New" strip                                                                          | P0  | S    | 2           | A7, G4 (data)              | L4   | done    |
| TR-C5                                                             | Tamal Station teaser section                                                                | P0  | S    | 2           | A7, F6                     | L4   | done    |
| TR-C6                                                             | "Save Files" jam timeline                                                                   | P1  | M    | 2           | A7, D1                     | L4   | done    |
| TR-C7                                                             | "Player Select" team section                                                                | P1  | M    | 2           | A7, F4                     | L4   | done    |
| TR-C8                                                             | Home composition, rhythm & integration                                                      | P0  | S    | 3           | C2–C7, B1, B2              | L4   | done    |
| **WS-D Games catalog** (`issues/WS-D-games.md`)                   |
| TR-D1                                                             | Game data model, `ref` pairing, import 15-game catalog                                      | P0  | L    | 1           | A1, H2                     | L3   | done    |
| TR-D2                                                             | Library page: filters, search, sort                                                         | P0  | M    | 2           | D1, D4                     | L3   | done    |
| TR-D3                                                             | Game page template                                                                          | P0  | M    | 2           | D1, D4, A7                 | L3   | done    |
| TR-D4                                                             | Cartridge & game-card components (all shells)                                               | P0  | M    | 2           | D1, A7 (soft F3)           | L3   | done    |
| TR-D5                                                             | Screenshot lightbox                                                                         | P1  | S    | 2           | D3                         | L3   | done    |
| TR-D6                                                             | Per-game OG card generator                                                                  | P1  | M    | 3           | D1, F2                     | L3   | done    |
| **WS-E WebGL & Shaders** (`issues/WS-E-webgl.md`)                 |
| TR-E1                                                             | FX infrastructure: vendor three.js, renderer, low-res target, palette bridge, debug overlay | P0  | M    | 2           | A4, A5                     | L5   | done    |
| TR-E2                                                             | Hero scene: sky, stars, perspective-grid shader                                             | P0  | L    | 2           | E1, F5                     | L5   | done    |
| TR-E3                                                             | Mascot billboard + steam particles                                                          | P0  | M    | 2           | E2, F2                     | L5   | done    |
| TR-E4                                                             | CRT post-process shader + strength control                                                  | P0  | M    | 2           | E1, A6                     | L5   | done    |
| TR-E5                                                             | 3D cartridge carousel scene (+ foil shader)                                                 | P1  | L    | 2           | E1, C3, F3                 | L5   | done    |
| TR-E6                                                             | Dithered palette background shader (sub-pages)                                              | P1  | M    | 2           | E1                         | L5   | done    |
| TR-E7                                                             | Performance governor, context-loss & fallback handoff                                       | P0  | M    | 2           | E1                         | L5   | done    |
| TR-E8                                                             | Channel-change transition overlay                                                           | P2  | S    | 3           | E1, B4                     | L5   | done    |
| TR-E9                                                             | Tier 3: bloom + higher render scale                                                         | P2  | S    | 3           | E2, E7                     | L5   | done    |
| TR-E10                                                            | Tree-shaken FX bundle build (local esbuild, committed output)                               | P2  | S    | 3           | E1–E7                      | L5   | todo    |
| TR-E11                                                            | Tier 1 fallback: canvas-2D starfield + CSS steam/CRT overlay                                | P0  | M    | 2           | A4, A5, F5                 | L5   | done    |
| **WS-F Art & Assets** (`issues/WS-F-art-assets.md`)               |
| TR-F1                                                             | Palette finalisation, palette PNGs, owner approval pack                                     | P0  | S    | 1           | –                          | L6   | done    |
| TR-F2                                                             | Brand set: mascot + wordmark exports                                                        | P0  | S    | 1           | A1                         | L6   | done    |
| TR-F2b                                                            | Mascot pixel-art sprite (needs owner approval)                                              | P2  | M    | 3           | F1, F2                     | L6   | blocked |
| TR-F3                                                             | Cartridge shells + console sprites                                                          | P0  | L    | 2           | F1                         | L6   | done    |
| TR-F4                                                             | UI kit: icon set, glyphs, cursors, badges, trophies, CRT frame, portraits                   | P0  | L    | 2           | F1                         | L6   | done    |
| TR-F5                                                             | Backgrounds & hero static pre-render (Tier 0 fallback)                                      | P0  | M    | 2           | F1, F2                     | L6   | done    |
| TR-F6                                                             | Optimise existing assets, re-encode video, remove duplicates                                | P0  | M    | 1           | A1                         | L6   | done    |
| TR-F7                                                             | Favicons, app icons, manifest                                                               | P1  | S    | 2           | F2                         | L6   | done    |
| TR-F8                                                             | Synth SFX module (WebAudio)                                                                 | P1  | S    | 2           | A4                         | L7   | done    |
| TR-F9                                                             | Cover normalisation (10:9 labels, WebP, focus)                                              | P0  | M    | 2           | D1, F6                     | L6   | done    |
| **WS-G Engagement** (`issues/WS-G-engagement.md`)                 |
| TR-G1                                                             | Local profile + trophies engine + trophy shelf                                              | P1  | M    | 2           | A4, A6                     | L2   | done    |
| TR-G2                                                             | Mini-game "Tamal Catch"                                                                     | P1  | L    | 2           | A5, F8, G1                 | L7   | done    |
| TR-G3                                                             | Easter eggs: Konami, mascot click, cheat-code list                                          | P1  | S    | 3           | G1                         | L2   | done    |
| TR-G4                                                             | News data + devlog page + Atom feed                                                         | P0  | M    | 2           | A5, H2                     | L3   | done    |
| TR-G5                                                             | Welcome-back toast & NEW badges                                                             | P1  | S    | 3           | G1, G4                     | L2   | done    |
| TR-G6                                                             | Outbound-CTA component (itch/Instagram/TikTok) + click events                               | P1  | S    | 2           | B2                         | L1   | done    |
| **WS-H Content & i18n** (`issues/WS-H-content-i18n.md`)           |
| TR-H1                                                             | Voice guide + copy rewrite (EN/ES)                                                          | P0  | M    | 2           | H2                         | L3   | done    |
| TR-H2                                                             | i18n structure: namespaces, pairing, fallbacks                                              | P0  | S    | 1           | A1                         | L3   | done    |
| TR-H3                                                             | About page redesign                                                                         | P0  | M    | 2           | A7, H1 (soft C7, F4)       | L3   | done    |
| TR-H4                                                             | Console page (`/console/`)                                                                  | P0  | L    | 2           | A7, F6, E1 (soft)          | L7   | done    |
| TR-H5                                                             | Press kit page                                                                              | P2  | S    | 3           | A7                         | L3   | done    |
| **WS-I Quality & Release** (`issues/WS-I-quality-release.md`)     |
| TR-I1                                                             | Test harness: Lighthouse, axe, Playwright matrix, link & asset checkers                     | P0  | M    | 2           | A1                         | L8   | done    |
| TR-I2                                                             | Fallback verification: no-JS, reduced-motion, no-WebGL, context loss                        | P0  | M    | 3           | all Wave 2 P0 issues       | L8   | done    |
| TR-I3                                                             | Performance budget verification & tuning                                                    | P0  | M    | 3           | all Wave 2 P0 issues       | L8   | review  |
| TR-I4                                                             | Cross-browser & device pass                                                                 | P1  | M    | 3           | all Wave 2 issues          | L8   | wip     |
| TR-I5                                                             | Docs finalisation, screenshots, placeholder audit                                           | P0  | M    | 3           | all Wave 2 issues          | L8   | done    |
| TR-I6                                                             | Analytics events + consent handling                                                         | P0  | S    | 3           | A5, D-09 (default applies) | L1   | done    |
| TR-I7                                                             | Cutover: remove legacy files, redirects check, release PR                                   | P0  | S    | 3           | I2, I3, I5, I6             | L8   | review  |
| TR-I8                                                             | Post-launch review (2 weeks)                                                                | P2  | S    | post-launch | I7                         | L8   | todo    |

Counts: P0 = 44 · P1 = 18 · P2 = 6 (total 68; `tools/backlog-stats.mjs` from TR-I1 recomputes this from the table — keep it in sync).

## 3. Dependency graph (critical path in bold)

```mermaid
flowchart TD
  A1 --> A2 & A3 & A4 & F2 & F6 & H2 & D1 & I1
  A2 --> A7
  A2 & A3 & A4 --> A5
  A4 & A5 & A7 --> A6
  A5 & A7 --> B1 & B5 & C2 & G2
  H2 --> B1 & D1 & H1 & G4
  D1 & A7 --> D4
  D1 & D4 --> C3 & D2 & D3
  F2 & F5 --> C2
  A4 & A5 --> E1
  E1 & F5 --> E2 --> E3
  E1 --> E4 & E6 & E7
  A4 & A5 & F5 --> E11
  E1 & C3 & F3 --> E5
  C2 & C3 & C4 & C5 --> C8
  C8 & D2 & D3 & H3 & H4 --> I2 --> I7
  E7 & E11 --> I2
  I3 --> I7
  I5 --> I7
  classDef crit fill:#402563,stroke:#E78889,color:#FEFEFC;
  class A1,A2,A5,D1,D4,C3,C8,I2,I7 crit;
```

**Critical path:** A1 → A2 → A5 → D1 → D4 → C3 → C8 → I2 → I7. Everything else hangs off it; keep these on the strongest/fastest agents.

## 4. Lanes (suggested agent allocation)

A _lane_ is a long-running agent assignment with a coherent file-ownership area. One lane = one agent at a time (to avoid merge conflicts). Providers/models can be mixed freely; pick by task nature.

| Lane                      | Focus                                      | Issues (in order)                                      | Best-suited agent profile                            |
| ------------------------- | ------------------------------------------ | ------------------------------------------------------ | ---------------------------------------------------- |
| **L1** Foundation / CSS   | tokens, primitives, footer, SEO            | A1 → A2 → A3 → A7 → B2 → B6 → B4 → A8 → G6 → I6        | Strong CSS/HTML & architecture discipline            |
| **L2** JS core            | settings, layout shell, options, profile   | A4 → A5 → A6 → G1 → G3 → G5                            | Careful vanilla-JS engineer, accessibility-aware     |
| **L3** Content / data     | data model, library, game page, copy       | H2 → D1 → D4 → D2 → D3 → D5 → H1 → H3 → G4 → H5 → D6   | Jekyll/Liquid + writing/localisation (EN/ES)         |
| **L4** Home UI            | all home sections                          | B1 → C2 → C3 → C4 → C5 → C6 → C7 → C1 → C8             | UI engineer with strong visual sense                 |
| **L5** WebGL              | three.js, shaders, governor                | E1 → E2 → E3 → E4 → E7 → E11 → E6 → E5 → E8 → E9 → E10 | Graphics programmer (GLSL, three.js, perf)           |
| **L6** Pixel art & assets | brand, sprites, backgrounds, optimisation  | F1 → F2 → F6 → F5 → F3 → F4 → F9 → F7 → F2b            | Image-capable agent / artist; scripting for pipeline |
| **L7** Features           | console page, mini-game, 404, gamepad, SFX | F8 → B5 → H4 → G2 → B3                                 | Full-stack with game-programming taste               |
| **L8** QA / release       | harness, fallbacks, perf, docs, cutover    | I1 → (wait) → I2 → I3 → I4 → I5 → I7                   | Methodical tester; Playwright/Lighthouse             |

Minimum viable staffing for P0 in ~2 h: **L1, L2, L3, L4, L5, L6** (6 agents) + L7/L8 part-time.

## 5. File ownership matrix (prevents merge conflicts)

| Path                                                                            | Owner lane                                                                                                                                                           | Others may                                               |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `_config.yml`, `Gemfile`, `Dockerfile`, `.gitignore`                            | L1 (A1)                                                                                                                                                              | request changes in the issue file                        |
| `assets/css/{reset,tokens,base,layout}.css`, `themes/*`                         | L1                                                                                                                                                                   | add tokens only via PR to L1 / A2 follow-up              |
| `assets/css/components/<name>.css`                                              | lane that owns the component's issue                                                                                                                                 | –                                                        |
| `assets/css/pages/home.css`                                                     | L4                                                                                                                                                                   | –                                                        |
| `assets/css/pages/{library,game}.css`                                           | L3                                                                                                                                                                   | –                                                        |
| `assets/css/pages/{about}.css`                                                  | L3                                                                                                                                                                   | –                                                        |
| `assets/css/pages/{console,404}.css`                                            | L7                                                                                                                                                                   | –                                                        |
| `assets/js/core/*`                                                              | L2                                                                                                                                                                   | –                                                        |
| `assets/js/ui/carousel.js`                                                      | L4                                                                                                                                                                   | L5 reads its API only                                    |
| `assets/js/ui/{gamepad-nav,konami}.js`                                          | L7 / L2                                                                                                                                                              | –                                                        |
| `assets/js/fx/**`, `assets/vendor/three/**`                                     | L5                                                                                                                                                                   | –                                                        |
| `assets/js/games/**`                                                            | L7                                                                                                                                                                   | –                                                        |
| `_layouts/base.html`, `_includes/head*.html`                                    | L2                                                                                                                                                                   | add `<link>`/`<script>` through `_data/assets.yml`       |
| `_layouts/home.html`                                                            | L4 (C8 composes)                                                                                                                                                     | sections are separate includes in `_includes/home/`      |
| `_includes/home/*.html`                                                         | L4                                                                                                                                                                   | –                                                        |
| `_includes/components/*.html`                                                   | owning issue lane                                                                                                                                                    | –                                                        |
| `_layouts/{library,game}.html`, `_projects/**`, `_data/games*`                  | L3                                                                                                                                                                   | –                                                        |
| `_layouts/{about,console}.html`                                                 | L3 / L7                                                                                                                                                              | –                                                        |
| `_data/i18n/{en,es}.yml`                                                        | shared, **namespaced**: `nav.*` B · `home.*` C · `lib.*` `game.*` D · `about.*` H3 · `console.*` H4 · `options.*` `fx.*` A6 · `trophy.*` `toast.*` G · `common.*` H2 | append-only inside your namespace; never reorder others' |
| `_data/assets.yml`                                                              | shared, append-only list entries                                                                                                                                     | add your file at the position documented in the file     |
| `assets/img/**`, `assets/video/**`, `assets/fonts/**`, `tools/**`, `_source/**` | L6 (L1 for fonts, L8 for test tools)                                                                                                                                 | –                                                        |
| `docs/redesign/**`                                                              | all (own your issue block); L8 final pass                                                                                                                            | status column & issue block only                         |

> **Ownership amendments** (from issue-spec review) are in `04-technical-architecture.md §12` (A-18) and override this table where they differ.

## 6. Interface freeze points

**Wave 1 contracts are FROZEN (2026-12-10).** Changes require a `10-decisions.md` entry and a ping in every affected issue:

1. **CSS tokens & theme contracts (`TR-A2`, `TR-F1`):** `assets/css/tokens.css` (`--tr-coin-400: #E2E6F3`, `--tr-accent-hi: #F4B1B1`, `--tr-bevel-hi`, `--tr-z-toast: 90`, `--tr-nav-h: max(48px, calc(var(--tr-px) * 12))`) and `assets/css/themes/{night,dmg,day}.css` (`dmg` `--tr-surface: #0F380F`; `day` `--tr-bg-deep: #E5D9C8`, `--tr-border: #8C7760`, `--tr-accent: #9A3F58`).
2. **State attributes, storage keys, events, and core JS APIs (`TR-A4`, `TR-A5`):** `04 §12 A-05` defaults (`theme: 'auto'`, `fx: 'auto'`, `motion: 'auto'`, `sound: false`, `volume: 0.6`, `text: 'pixel'`, `crt: 60`), `tr.settings.v1` / `tr.fx.session`, `settings.{get,set,subscribe,reset}`, `capabilities.{resolveTier,webgl2Supported,detect}`, `fx-loader.maybeLoadFX`, `tr:settings` & `tr:fxfail`, and `window.TR` debug-only exposure.
3. **File/folder layout & asset loader (`TR-A1`, `TR-A2`, `TR-A3`, `TR-A5`):** `_data/assets.yml` (`preload_fonts` strictly 2 WOFF2s, ordered `css:` layers), `_layouts/base.html`, `_includes/{head,head-boot,head-legacy,assets-css}.html`.
4. **Game front-matter schema (`TR-D1`):** 30 `_projects/*.md` files (15 EN/ES `ref` pairs, `layout: game`, `description <= 140` chars, `itch_only: true` stubs with `sitemap: false`, validated by `tools/validate-games.mjs`).
5. **Component primitives (`TR-A7`):** `.tr-btn`, `.tr-panel`, `.tr-badge`, `.tr-section-head`, `.tr-toast`, `.tr-icon` CSS classes, `_includes/components/{panel,badge,section-head,toast,icon}.html` signatures, and `assets/js/ui/toast.js` (`showToast(message, opts)`). _(Cartridge `.tr-cart` / `.tr-game-card` lands in Wave 2 `TR-D4`.)_
6. **i18n namespace map & `ref` pairing (`TR-H2`):** 14 namespaces (`common`, `nav`, `home`, `lib`, `game`, `about`, `console`, `options`, `fx`, `trophy`, `toast`, `news`, `press`, `error404`) + `# legacy` in `_data/i18n/{en,es}.yml`, `_includes/helpers/lang-pair.html` variables, validated by `tools/check-i18n.mjs`.
7. **Contract amendments:** `A-01`…`A-20` in `04-technical-architecture.md §12`.
