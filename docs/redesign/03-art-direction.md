# 03 — Art Direction

> Source of truth for every visual decision. If an agent needs a colour, font, spacing, easing or effect that is not listed here, they **add it here first** (and to `assets/css/tokens.css`), then use it.

## 1. Direction in one paragraph

**"Night Arcade, painted tamal."** A deep-purple night sky with a synthwave perspective grid (straight from the boot/loading splash and the itch.io profile), chunky pixel UI (HUD frames, buttons, cartridges), and one hand-painted hero: the **tamal on a plate**, our mascot. The contrast between the _crisp pixel world_ and the _soft painterly mascot_ is the studio's signature — it already exists in the splash screens, so we preserve it instead of "fixing" it. Warm accents (coral, corn-husk) pop against cool purples. Everything feels like it is displayed on a slightly warm CRT in a dark room. A Game Boy green theme and a bright daylight theme are alternates, not afterthoughts.

Mood keywords: _nostalgic · cozy-night · tactile · slightly weird · playful · handmade_.
Anti-keywords: _corporate · glossy 3D · neon-overload · noisy · cluttered · skeuomorphic realism_.

References inside the project (open these before designing): `assets/splash/Gemini_Generated_TamalRosita-boot-splash.jpg`, `…-loading-splash.jpg`, `assets/splash/boot-logo.png`, `assets/splash/TamalRositaSplashVideo.mp4` (CRT glitch → logo → typed title → glow), the itch.io profile header and theme, `docs/concept/wip-landing-page.jpg` (old room concept: keep the _cartridge-frame_ idea, drop the room).

## 2. Colour

### 2.1 Core palette ("Night" theme — default)

Sampled from the owner's itch.io theme CSS (exact) and splash art (approximate, marked ≈). Contrast ratios computed against WCAG 2.1 formula; "AA text" means ≥ 4.5:1.

| Token            | Hex                                              | Role                                                               | Source                            | Contrast vs `--tr-night-800` |
| ---------------- | ------------------------------------------------ | ------------------------------------------------------------------ | --------------------------------- | ---------------------------- |
| `--tr-void-900`  | `#150E28`                                        | Deepest background / canvas clear colour                           | splash sky ≈                      | —                            |
| `--tr-night-800` | `#1C0D2F`                                        | Page background                                                    | itch `body` bg (exact)            | —                            |
| `--tr-panel-700` | `#27183A`                                        | Cards, HUD panels                                                  | itch `--itchio_gray_back` (exact) | —                            |
| `--tr-line-600`  | `#402563`                                        | Borders, dividers, inactive frames                                 | itch border (exact)               | —                            |
| `--tr-grid-500`  | `#7B3FBF`                                        | Synthwave grid lines, decorative glow. **Decorative only** (2.9:1) | splash grid ≈                     | 2.88 ✗ text                  |
| `--tr-ink-50`    | `#FEFEFC`                                        | Primary text                                                       | itch text (exact)                 | 18.1 ✓                       |
| `--tr-lilac-300` | `#B8A9E0`                                        | Secondary text, icons                                              | new, derived from grid            | 8.5 ✓                        |
| `--tr-muted-400` | `#A89BC4`                                        | Tertiary text, captions                                            | new                               | 7.1 ✓                        |
| `--tr-coral-400` | `#E78889`                                        | **Primary accent**: links, CTAs, focus                             | itch link colour (exact)          | 7.2 ✓                        |
| `--tr-coral-600` | `#BF6C6A`                                        | Pressed state, shadows of coral                                    | tamal filling ≈                   | —                            |
| `--tr-husk-400`  | `#D19574`                                        | **Secondary accent**: badges, highlights, "warm light"             | tamal corn husk ≈                 | 7.2 ✓                        |
| `--tr-plate-300` | `#AEB4E8`                                        | Info / tertiary accent                                             | tamal plate ≈                     | 9.1 ✓                        |
| `--tr-coin-400`  | `#E2E6F3` _(confirmed silver-platinum, `D-02a`)_ | Trophies, scores, badge highlights (`D-02a`)                       | new                               | 14.8 ✓                       |
| `--tr-ok-400`    | `#8BAC0F`                                        | Success; also DMG mid-light                                        | Game Boy                          | 7.0 ✓                        |

Button text on coral: `--tr-night-800` on `--tr-coral-400` = **7.2:1** ✓.

Usage ratio guideline (visual weight): 60 % night/panel · 25 % ink/lilac · 10 % coral · 4 % husk · 1 % plate/coin. Never put coral and husk text adjacent at equal size — one accent per component.

### 2.2 Theme variants

Themes change tokens only (never component CSS). Switched with `<html data-theme="…">`.

| Theme               | `data-theme` | Intent                           | Background | Surface   | Text                  | Accent    | Notes                                                                                                                                  |
| ------------------- | ------------ | -------------------------------- | ---------- | --------- | --------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Night** (default) | `night`      | Brand default                    | `#1C0D2F`  | `#27183A` | `#FEFEFC`             | `#E78889` | Used when `prefers-color-scheme: dark` or no preference.                                                                               |
| **DMG**             | `dmg`        | Game Boy 4-shade nostalgia       | `#0F380F`  | `#306230` | `#9BBC0F` / `#8BAC0F` | `#9BBC0F` | 4-colour only. `#0F380F` on `#9BBC0F` = 6.0 ✓; `#306230` on `#9BBC0F` = 3.3 (large text/decor only). Shaders quantise to the 4 shades. |
| **Day**             | `day`        | Light mode, readable in sunlight | `#F6EEE3`  | `#EADFD0` | `#2A1A33`             | `#9A3F58` | Text 14.1 ✓; accent `#9A3F58` on bg 5.7 ✓ (do **not** use `#B4506A`, 4.25 ✗). Used when `prefers-color-scheme: light`.                 |

Theme switching rules:

1. Resolution order: saved choice → `prefers-color-scheme` → `night`.
2. Resolved **before first paint** by an inline script in `<head>` (fixes F-13).
3. Shaders read colours from CSS custom properties through `getComputedStyle` and update on `tr:settings` events (no hard-coded hex in GLSL).
4. Window `forced-colors: active` → drop all decorative colour, use system colours, keep borders.

### 2.3 Gradients & glow

- Sky: linear `--tr-void-900 → #2A1245 (≈ plum)` top → bottom.
- Horizon glow: radial `--tr-grid-500` at 35 % alpha, 40 % of viewport height.
- Warm glow ("lamp"): `--tr-husk-400` at 25 % alpha (replaces the lamp light cone).
- Glow is only used on: focused/selected game, primary CTA hover, mascot rim. Never on body text.

## 3. Typography

| Role                        | Family                                                          | Why                                                                                                                                                  | Sizes                                                   | Usage rules                                                                                      |
| --------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Wordmark**                | **`Press Start 2P`** / bitmap lockup (`logo-wordmark.webp/svg`) | Confirmed by owner (D-07): the splash wordmark uses `Press Start 2P`; ship bitmap/SVG lockups where exact lockup geometry with the mascot is needed. | height 48–160 px                                        | Use crisp pixel rendering or bitmap lockup.                                                      |
| **Display / headings / UI** | **Jersey 15** (OFL, Google Fonts)                               | Matches the owner's itch.io profile (`--itchio_font_family: 'Jersey 15'`), readable at small sizes, full Latin incl. `ñ¿¡áéíóúü` (verify, A3).       | `--tr-text-h1` 3.5–5 rem, `h2` 2–2.75 rem, `h3` 1.5 rem | Headings and nav. Uppercase optional for eyebrow labels.                                         |
| **Pixel label**             | **Press Start 2P** (OFL)                                        | Existing brand equity; best for tiny HUD labels and numbers.                                                                                         | multiples of 8 px: 8, 16, 24, 32                        | **Labels only** (≤ 3 words): button hints, badges, scores, years. Never paragraphs (fixes F-09). |
| **Body / long-form**        | **Atkinson Hyperlegible** (OFL)                                 | Designed for legibility; contrasts nicely with pixel faces; full Latin.                                                                              | 1–1.25 rem, `line-height 1.6`, `max-width 65ch`         | Game descriptions, About, news.                                                                  |

- All fonts **self-hosted** as subsetted `woff2` in `assets/fonts/` (Latin + Latin-1 supplement + punctuation + arrows `← → ↑ ↓ ▶ ◀`), `font-display: swap`, preload only Jersey 15 regular and Atkinson regular. Removes the Google Fonts dependency (F-19). Licences copied to `assets/fonts/LICENSES.md`.
- Type scale tokens (`clamp()` fluid): `--tr-text-xs .75rem`, `sm .875`, `md 1`, `lg 1.25`, `xl 1.5`, `2xl 2`, `3xl 3`, `4xl 4.5`. Root font size returns to `100%` (the current `115%` is removed).
- Pixel fonts must render crisp: `-webkit-font-smoothing: none` on `Press Start 2P` labels and sizes in multiples of 8 px (or `calc(var(--tr-px) * 2)`).
- Text shadow on headings: hard 1-px-grid shadow only (`2px 2px 0 var(--tr-void-900)`), no blur. The current multi-layer embossed title effect is **removed** (reads dated; blurs on small screens).
- A **"Readable text" option** in Options swaps all Jersey/Press Start body use for Atkinson (for users who dislike pixel fonts). Same layout, different `--tr-font-ui`.

## 4. The pixel grid ("art pixel")

All pixel visuals share one unit so assets, CSS, and WebGL align:

- `--tr-px`: 1 art pixel in CSS px. **4px** ≥ 1280 w, **3px** 768–1279, **2px** < 768 (also changeable by user "Pixel size" in Options — stretch).
- Sprites are authored at 1× and scaled by **integer** multiples only (`image-rendering: pixelated`, **only** on `.tr-pixel` images; the body-wide rule is removed — fixes F-10). Painterly images (mascot, covers that are not pixel art) use default smoothing.
- WebGL canvases render to an internal low-resolution target (`canvasCSSsize / --tr-px`, e.g. 480×270 at 1920×1080) and upscale with **nearest** filtering. This gives the authentic look _and_ is cheap (≈ 1/16 of the fragment cost).
- UI frames are 9-slice sprites with 2-art-pixel borders; corners are stepped (no `border-radius`).
- Shadows: hard offset `1×1 art px` in `--tr-void-900`; no blurred box-shadows except focus glow.
- Spacing scale in art pixels: `--tr-space-1 = 1px*px … 2 / 3 / 4 / 6 / 8 / 12 / 16` (`calc(var(--tr-px) * n)`).

## 5. Components (visual spec; implementation in D/B workstreams)

| Component                      | Spec                                                                                                                                                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **HUD nav**                    | 12-art-px-high bar, `--tr-panel-700` with 2px bottom line `--tr-line-600`; active tab has coral underline stepped 1 art px; compacts to 8 art px after scrolling 64px.                                                                                                                                     |
| **Button `.tr-btn`**           | Primary: coral fill, night text (Jersey 15, uppercase), 2-art-px bevel (light top-left `#F4B1B1`, dark bottom-right `--tr-coral-600`), pressed = translate(1px,1px) with bevel flipped. Secondary: panel fill, lilac text, line border. Focus: 2px `--tr-plate-300` outline + 2px offset (always visible). |
| **Panel `.tr-panel`**          | `--tr-panel-700`, 9-slice border `--tr-line-600`, optional title tab ("window title") in Press Start 2P 8px.                                                                                                                                                                                               |
| **Cartridge `.tr-cart`**       | Shells for `gameboy` (grey, notched corner), `arcade` (PCB/black cart with marquee), `n64` (existing), `pc` (floppy/CD-style), `vr` (visor card). Cover label ratio **10:9** (Game Boy native 160×144). Idle: 1-art-px bob (`steps(2)`, 1.2 s); hover/focus: lifts 2 art px, glow `--tr-husk-400`.         |
| **Badge `.tr-badge`**          | Press Start 2P 8px, 1-art-px border, colour by type: platform = plate, jam = husk, new = coin, lang = lilac.                                                                                                                                                                                               |
| **Dialog** (Options, lightbox) | Native `<dialog>`; panel style; backdrop = void 80 % + CRT dither pattern.                                                                                                                                                                                                                                 |
| **Toast**                      | Bottom-left, panel, 6 s, `role="status"`.                                                                                                                                                                                                                                                                  |
| **Cursor**                     | Optional pixel hand cursor over interactive cards (`cursor: url(...) 8 8, pointer`), only with `pointer: fine`; never over text fields.                                                                                                                                                                    |
| **Focus ring**                 | Always visible, 2 art-px `--tr-plate-300`; never `outline: none` without replacement.                                                                                                                                                                                                                      |

## 6. Motion

Principles: _stepped, short, purposeful_. Motion explains state (selection, arrival) — never decorates text.

| Token            | Value                      | Use                          |
| ---------------- | -------------------------- | ---------------------------- |
| `--tr-dur-fast`  | `120ms`                    | hover, press                 |
| `--tr-dur-med`   | `220ms`                    | selection, panels            |
| `--tr-dur-slow`  | `480ms`                    | section reveals              |
| `--tr-ease-step` | `steps(4, end)`            | pixel-style UI transitions   |
| `--tr-ease-out`  | `cubic-bezier(.2,.8,.2,1)` | WebGL camera, large moves    |
| Sprite fps       | 8 or 12                    | idle animations (`steps(n)`) |

Choreography:

- **Boot overlay (first visit/session, ≤ 2.5 s, skippable):** CRT turn-on line → noise burst → mascot + wordmark fade (derived from `TamalRositaSplashVideo.mp4` beats) → overlay slides up. Content is already loaded behind it. See TR-C1.
- **Page enter:** content blocks reveal with a 4-step pixel dissolve (CSS `mask` + `steps`), staggered 40 ms, total ≤ 400 ms.
- **Page leave:** optional "channel change" flash (View Transitions API when supported; otherwise none).
- **Idle:** mascot bobs 2 art px and puffs steam every ~3 s.
- **Reduced motion:** `prefers-reduced-motion: reduce` **or** Options → Motion = Off ⇒ no boot overlay, no parallax, no bob, no flicker/noise, no smooth-scroll; cross-fades ≤ 100 ms at most. Static images replace animated ones.
- **Flashing:** nothing flashes more than 3×/second (WCAG 2.3.1). CRT flicker amplitude ≤ 2 % luminance.

## 7. Effects catalogue (what, where, which tier)

| Effect                                                | Where                                                                                                      | Tier                                                          | Tech                     | Notes                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------ | -------------------------------------------------------- |
| Static CRT vignette + subtle scanlines                | Full-page overlay **behind** text (`z-index` below content) in Tier 1+; on hero canvas as shader in Tier 2 | 1+                                                            | CSS gradients / shader   | Strength user-adjustable, 0 = off. Never over body text. |
| Synthwave grid horizon                                | Hero, Console page                                                                                         | 0 (static image) → 2 (shader)                                 | image / GLSL             | Scroll-linked speed in Tier 2.                           |
| Starfield twinkle                                     | Hero background                                                                                            | 0 (image) / 1 (canvas 2D) / 2 (points shader)                 | –                        | Stepped twinkle at 4 fps.                                |
| Mascot billboard + steam particles                    | Hero                                                                                                       | 0 (static `<img>`) / 1 (CSS sprite steam) / 2 (WebGL sprites) | –                        |                                                          |
| 3D cartridge carousel                                 | Game Select                                                                                                | 0–1 (DOM scroll-snap) / 2 (WebGL)                             | three.js                 | Foil shader on featured.                                 |
| Ordered-dither palette-mapped background              | Library, game pages, About                                                                                 | 1 (static PNG pattern) / 2 (fragment shader)                  | GLSL                     | Colours from theme tokens.                               |
| CRT post-process (curvature, mask, aberration, noise) | Hero canvas only                                                                                           | 2/3                                                           | GLSL                     | Never applied to DOM text.                               |
| Bloom                                                 | Hero mascot rim, selected cartridge                                                                        | 3                                                             | postprocess pass         | Tier 3 only, DPR-capped.                                 |
| Channel-change transition                             | Page navigation                                                                                            | 2 (overlay canvas) / CSS fallback                             | GLSL / CSS               | ≤ 250 ms.                                                |
| Konami rainbow                                        | Easter egg                                                                                                 | 1+                                                            | CSS hue-rotate / uniform | Respects reduced motion.                                 |

## 8. Sound (optional layer)

- **Default OFF.** Sound toggle (♪) in HUD; remembered. No audio ever plays before a user gesture.
- Synthesised UI blips via WebAudio (square/triangle oscillators + short envelopes): `move`, `select`, `back`, `coin`, `error`, `boot`. Zero audio files → zero weight. Spec in TR-F8.
- Optional chiptune loop for Console page (owner/audio collaborator provides; ≤ 300 KB OGG; D-10).
- Volume capped (−12 dBFS), master slider in Options.

## 9. Imagery & art asset rules

1. **Do not edit the mascot's painted look.** Scale with high-quality filtering; do not pixelate it. A _separate_ pixel-art mascot sprite (32×32 / 64×64) for tiny UI uses requires owner approval (D-02).
2. Game covers keep their native look; the cart label crops to 10:9 with `object-position` per game (front-matter `cover_focus`).
3. New pixel art follows the palette in §2 plus ≤ 8 extra tones per asset. Quantise with `magick … +dither -remap palette.png`.
4. No stock photos. AI-generated imagery may be used for **concept/reference only** unless the owner approves a specific asset for production (consistency + licensing).
5. Every shipped raster has: WebP (and AVIF for photos) + PNG fallback for sprites that must stay lossless; `width`/`height` attributes; `srcset` where > 1 display size.
6. Source files (`.kra`, `.aseprite`, large PNG/PSD/MP4) live in `_source/` (excluded from Jekyll build) — never in `assets/` (fixes F-18).

## 10. Design tokens file (contract — implement in TR-A2)

`assets/css/tokens.css`, declared inside `@layer tokens`:

```css
@layer tokens {
  :root {
    /* palette */
    --tr-void-900: #150e28;
    --tr-night-800: #1c0d2f;
    --tr-panel-700: #27183a;
    --tr-line-600: #402563;
    --tr-grid-500: #7b3fbf;
    --tr-ink-50: #fefefc;
    --tr-lilac-300: #b8a9e0;
    --tr-muted-400: #a89bc4;
    --tr-coral-400: #e78889;
    --tr-coral-600: #bf6c6a;
    --tr-husk-400: #d19574;
    --tr-plate-300: #aeb4e8;
    --tr-coin-400: #e2e6f3;
    --tr-ok-400: #8bac0f;

    /* semantic (themes override ONLY these) */
    --tr-bg: var(--tr-night-800);
    --tr-bg-deep: var(--tr-void-900);
    --tr-surface: var(--tr-panel-700);
    --tr-border: var(--tr-line-600);
    --tr-text: var(--tr-ink-50);
    --tr-text-2: var(--tr-lilac-300);
    --tr-text-3: var(--tr-muted-400);
    --tr-accent: var(--tr-coral-400);
    --tr-accent-press: var(--tr-coral-600);
    --tr-accent-hi: #f4b1b1;
    --tr-bevel-hi: var(--tr-accent-hi);
    --tr-accent-2: var(--tr-husk-400);
    --tr-info: var(--tr-plate-300);
    --tr-focus: var(--tr-plate-300);
    --tr-on-accent: var(--tr-night-800);
    --tr-coin: var(--tr-coin-400);
    --tr-ok: var(--tr-ok-400);
    --tr-grid: var(--tr-grid-500);
    --tr-sky-horizon: #2a1245;

    /* pixel unit */
    --tr-px: 4px;
    /* typography */
    --tr-font-ui: "Jersey 15", "Atkinson Hyperlegible", system-ui, sans-serif;
    --tr-font-label: "Press Start 2P", ui-monospace, monospace;
    --tr-font-body: "Atkinson Hyperlegible", system-ui, sans-serif;
    /* motion */
    --tr-dur-fast: 120ms;
    --tr-dur-med: 220ms;
    --tr-dur-slow: 480ms;
    --tr-ease-step: steps(4, end);
    --tr-ease-out: cubic-bezier(0.2, 0.8, 0.2, 1);
    /* layout */
    --tr-max: 72rem;
    --tr-gutter: clamp(1rem, 4vw, 2.5rem);
    --tr-nav-h: max(48px, calc(var(--tr-px) * 12));
    /* z-index scale */
    --tr-z-bg: -1;
    --tr-z-content: 1;
    --tr-z-nav: 50;
    --tr-z-dialog: 80;
    --tr-z-toast: 90;
    --tr-z-boot: 100;
  }
  @media (max-width: 1279px) {
    :root {
      --tr-px: 3px;
    }
  }
  @media (max-width: 767px) {
    :root {
      --tr-px: 2px;
    }
  }
}
```

Theme files (`themes/dmg.css`, `themes/day.css`) override only the _semantic_ tokens inside `@layer themes`.
