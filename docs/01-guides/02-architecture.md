# 02 — Technical Architecture

> **Living architecture overview (`v0.4.0`).** Describes how CSS, JavaScript, progressive rendering tiers, and storage contracts fit together in production.

---

## 1. Progressive Rendering Tiers (`0–3`)

The site is strictly **DOM-first**: HTML and CSS deliver a complete, accessible website before a single byte of JavaScript runs.

|  Tier | Name                 | What Runs                                                                                                                                                                    | When Selected                                                                   |
| ----: | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **0** | **Baseline**         | Pure HTML + CSS (`<picture>` AVIF/WebP hero, 2D CSS cartridges, native links)                                                                                                | JS disabled, `Save-Data`, 2G connection, or `?fx=0` / Options `0 — Off`         |
| **1** | **Retro 2D**         | Core UI JS + lightweight Canvas-2D starfield & CSS subtle scanline/steam (`fallback2d.js`), zero `three.js` download                                                         | Reduced motion, no WebGL2, low-memory device, or `?fx=1`                        |
| **2** | **Arcade 3D**        | Lazy-loaded `three.js` (`v0.187.0`) single shared WebGL2 renderer: Hero sky/stars/grid + mascot billboard + 3D cartridge carousel + alpha CRT shader + sub-page Bayer dither | Default on capable desktop & modern mobile (`pointer: coarse` auto-caps `<= 2`) |
| **3** | **Full CRT + Bloom** | Tier 2 + separable bloom pass + higher internal render scale                                                                                                                 | Capable desktop GPU or explicit `?fx=3` / Options selection                     |

- **URL overrides for testing:** Append `?fx=0..3`, `?theme=night|dmg|day`, `?motion=reduced|full`, or `?debug=fx` (enables the live FPS/draw-call HUD and `window.TR` debug object).
- **Runtime Governor (`assets/js/fx/governor.js`):** Monitors frame-time EMA; if sustained frame times exceed `22 ms`, steps down internal scale / bloom / WebGL automatically and hands off to Tier 1 on WebGL context loss.

---

## 2. Pre-Paint Boot & State Attributes

`_includes/head-boot.html` (`< 1024 B`, mirrored in `assets/js/head-boot.js`) runs synchronously in `<head>` before stylesheets paint, setting `<html>` attributes with zero flash:

- `data-theme="night|dmg|day"` (`auto` resolves via `prefers-color-scheme: light` → `day`, else `night`)
- `data-fx="0|1|2|3"`
- `data-motion="full|reduced"`
- `data-text="pixel|clean"`
- `data-crt="0..100"`

Precedence order: **URL query params → `sessionStorage` (`tr.fx.session`) → `localStorage` (`tr.settings.v1`) → OS `matchMedia` → defaults**.

---

## 3. CSS Cascade Layers & Theme Tokens

Stylesheets are listed in `_data/assets.yml` and declare an explicit cascade order:

```css
@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;
```

- **`tokens.css`:** Defines raw palette stops, fluid spacing, font stacks (`--tr-font-display`: `Press Start 2P`, `--tr-font-ui`: `Jersey 15`, `--tr-font-body`: `Atkinson Hyperlegible`), and `--tr-px` (`4px` desktop / `3px` tablet / `2px` compact).
- **`themes/{night,dmg,day}.css`:** Remap semantic variables (`--tr-bg`, `--tr-bg-deep`, `--tr-surface`, `--tr-border`, `--tr-text`, `--tr-accent`, `--tr-on-accent`).
- **Palette Bridge (`assets/js/fx/util/palette.js`):** Reads live computed CSS variables from `document.documentElement` and converts them to linear RGB `vec3` uniforms so GLSL3 shaders contain zero hard-coded hex colors.

---

## 4. Browser Storage & Privacy-First Analytics

All local storage keys are documented transparently inside the site's **Options → What's stored** panel and wiped cleanly by **Reset local data**:

| Key              | Storage          | Purpose                                                                                                  |
| ---------------- | ---------------- | -------------------------------------------------------------------------------------------------------- |
| `tr.settings.v1` | `localStorage`   | User theme, FX tier, motion, sound (`false` by default), volume, text mode, CRT strength                 |
| `tr.profile.v1`  | `localStorage`   | Local visit counter, last-seen timestamp (for `NEW` news badges), and unlocked trophy IDs (`7` trophies) |
| `tr.consent.v1`  | `localStorage`   | Analytics consent state (`granted` or `denied`)                                                          |
| `tr.fx.session`  | `sessionStorage` | Session-scoped governor step-down or `?fx=` session override                                             |
| `tr.boot.seen`   | `sessionStorage` | Ensures the skippable boot intro runs at most once per browser session                                   |

**Analytics (`assets/js/core/analytics.js`):** First paint triggers **`0` third-party network requests**. `gtag.js` is injected only after `load` + `requestIdleCallback` and gated by Consent Mode v2 (`tr.consent.v1`), sending strictly sanitized non-PII events (`itch_click`, `fx_tier`, `theme_change`, `trophy`, `game_select`).
