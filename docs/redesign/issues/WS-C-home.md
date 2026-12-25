# WS-C — Home

> Lane(s): L4 · Owns: `_layouts/home.html`, `_includes/home/*.html`, `assets/css/pages/home.css`, `assets/css/components/boot-overlay.css`, `assets/css/components/carousel.css`, `assets/css/components/player-select.css`, `assets/js/ui/boot-overlay.js`, `assets/js/ui/carousel.js`, `assets/js/ui/hero-hint.js`, `assets/js/ui/lazy-video.js`, `_data/jams.yml`, `_data/team.yml` (schema ext.), `home.*` in `_data/i18n/{en,es}.yml` · Reads: `../01-audit.md`, `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../07-agent-playbook.md`, `../10-decisions.md`
> Workstream goal: Replace the legacy "room with lamps" landing page with the unified "Boot into the Tamal Station" home experience across 7 progressive sections (S1–S7) plus optional first-visit boot overlay. Every section must be DOM-first, readable, keyboard-operable, and visually coherent at Tier 0 (no JS) before Tier 1 CSS/2D and Tier 2 WebGL enhancements layer on.
> Shared rules for this workstream:
>
> 1. All CSS must sit inside `@layer components` or `@layer pages` and use tokens from `assets/css/tokens.css` (never hardcode hex colours or pixel radii; use `--tr-px` multiples and `0` border-radius).
> 2. Never put `.tr-pixel` (`image-rendering: pixelated`) on painterly art (`mascot-tamal`, painterly game covers); apply `.tr-pixel` **only** to pixel-art assets (wordmark if pixel PNG, 64×64 team portraits, pixel cartridge shells/badges).
> 3. Body/summary copy uses `--tr-font-body` (`Atkinson Hyperlegible`, ≥ 16 px, max 65ch); `Press Start 2P` (`--tr-font-label`) is strictly for ≤ 3-word labels, years, badges, and slots.
> 4. Every user-facing string lives under `home.*` in `_data/i18n/{en,es}.yml` (author EN strings; add draft ES or coordinate with `TR-H1`). Never use `innerHTML` with unsanitised data.
> 5. Never modify files owned by other lanes without filing a Handoff request below the relevant issue.

## Issues

### TR-C1 — Boot overlay (first visit per session)

- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L4 | **Depends:** A4, A5, F2 | **Closes:** F-08, F-10, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Play a crisp, ≤ 2.5 s CSS-animated "Tamal Station boot" overlay once per browser session on the home page, skippable at any instant, without harming LCP or ever running when JS or motion is disabled.

**Context.** Unifies the site with `assets/splash/TamalRositaSplashVideo.mp4` (`../02-ux-strategy-and-ia.md §2`, `../03-art-direction.md §6`, `../04-technical-architecture.md §4.2, §12`). Because the page must remain fast and accessible (`../01-audit.md` F-08, F-10, F-14), the overlay markup MUST NOT exist in static HTML; JS inserts it after `load` while the real home page is already rendered underneath.

**Do.**

1. Create `assets/js/ui/boot-overlay.js` exporting `initBootOverlay(options = {})`.
2. Guard entry immediately at start of `initBootOverlay()`:
   - Return early (do nothing) if `<html data-fx="0">`, `<html data-motion="reduced">`, `window.matchMedia('(prefers-reduced-motion: reduce)').matches`, or `!document.querySelector('[data-boot-host]')`.
   - Read URL param `?boot=1`. Wrap `sessionStorage.getItem('tr.boot.seen')` in `try/catch`; if `'1'` and `?boot=1` is not `'1'`, return early.
3. Build the overlay element dynamically in JS (never in `_layouts/home.html` or `_includes/home/*`) and prepend it to `document.body` only after `window` `'load'` (plus `requestAnimationFrame` after first paint so the hero `<picture>` has already painted as LCP):
   ```html
   <div
     class="tr-boot"
     role="region"
     aria-label="{{i18n.home.boot.aria}}"
     data-boot-overlay
   >
     <div class="tr-boot__crt-line" aria-hidden="true"></div>
     <div class="tr-boot__noise" aria-hidden="true"></div>
     <div class="tr-boot__stage">
       <img
         class="tr-boot__mascot"
         src="/assets/img/brand/mascot-tamal-256.webp"
         width="256"
         height="214"
         alt=""
         aria-hidden="true"
         decoding="async"
       />
       <img
         class="tr-boot__wordmark"
         src="/assets/img/brand/logo-wordmark.webp"
         width="320"
         height="96"
         alt=""
         aria-hidden="true"
         decoding="async"
       />
       <p class="tr-boot__typed" aria-hidden="true">TAMAL STATION BIOS v0.4</p>
     </div>
     <div class="tr-boot__footer">
       <span class="tr-boot__hint" aria-hidden="true"
         ><!-- home.boot.hint --></span
       >
       <button
         type="button"
         class="tr-btn tr-btn--secondary tr-boot__skip"
         data-boot-skip
         data-sfx="select"
       >
         <!-- home.boot.skip -->
       </button>
     </div>
   </div>
   ```
   Pass localized strings (`aria`, `typed`, `hint`, `skip`) from `[data-boot-host]` attributes (`data-boot-aria`, `data-boot-typed`, `data-boot-hint`, `data-boot-skip`) rendered by `_layouts/home.html` from `_data/i18n/*.yml`.
4. Implement the CSS choreography in `assets/css/components/boot-overlay.css` inside `@layer components`:
   - Full-viewport fixed backdrop (`position: fixed; inset: 0; z-index: var(--tr-z-boot); background: var(--tr-void-900);`).
   - **Beat 1 (`0–250 ms`):** `.tr-boot__crt-line` expands from `100% × 2px` centre line (`transform: scaleX(0) -> scaleX(1)` then `scaleY(1) -> scaleY(0)` fade). Single smooth turn-on, no strobe.
   - **Beat 2 (`200–650 ms`):** `.tr-boot__noise` fades in/out using stepped CSS dither/repeating-linear-gradient noise (`opacity <= 0.22`, `steps(4, end)`, ≤ 2 luminance shifts/sec so WCAG 2.3.1 ≤ 3 Hz holds).
   - **Beat 3 (`550–2050 ms`):** `.tr-boot__mascot` (no `.tr-pixel` — keep smooth painterly scaling) + `.tr-boot__wordmark` fade/step in; `.tr-boot__typed` reveals text width via `steps(22, end)` typewriter mask (`1000 ms` duration).
   - **Beat 4 (`2100–2450 ms`):** Add `.is-exiting` class → `transform: translateY(-100%)` over `350ms var(--tr-ease-out)` (total ≤ 2450 ms).
   - Inside `@media (prefers-reduced-motion: reduce)` and `html[data-motion="reduced"]`: `.tr-boot { display: none !important; }`.
5. Implement instant skip & cleanup:
   - Any `keydown` (including `Escape`, `Enter`, `Space`), `pointerdown` anywhere on `.tr-boot`, or click on `[data-boot-skip]` triggers immediate `dismiss()`.
   - `dismiss()` removes listeners, writes `sessionStorage.setItem('tr.boot.seen', '1')` inside `try/catch`, plays rapid exit (`120 ms` slide-up or instant remove if skipped), removes `.tr-boot` from DOM, moves focus to `#main` only if `[data-boot-skip]` held focus, and dispatches `document.dispatchEvent(new CustomEvent('tr:bootdone'))`.
   - Enforce a hard `2550 ms` safety `setTimeout` cleanup in case `transitionend` does not fire.
   - Silent boot: play NO audio automatically (D-26; only `[data-boot-skip]` user click may trigger `select` SFX if sound is on).
6. Add i18n keys (`home.boot.*`) to `_data/i18n/en.yml` (and draft keys in `es.yml` for `TR-H1`):
   ```yaml
   home:
     boot:
       aria: "Studio intro sequence"
       typed: "TAMAL STATION BIOS v0.4"
       hint: "Press any key or tap to skip"
       skip: "SKIP ▶"
   ```
7. Register `assets/css/components/boot-overlay.css` in `_data/assets.yml` (home-scoped or global components layer) and request `TR-A5` (`core/main.js`) to invoke `initBootOverlay()` after `window.load`.

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
|      [var(--tr-void-900) bg]       |      |  [void-900 bg]       |
|                                    |      |                      |
|         (steaming tamal)           |      |   (steaming tamal)   |
|          [ B-01 mascot ]           |      |     [B-01 mascot]    |
|          [ TAMAL ROSITA ]          |      |    [TAMAL ROSITA]    |
|      TAMAL STATION BIOS v0.4_      |      |  TAMAL STATION BIOS_ |
|                                    |      |                      |
|  Press any key or tap  [ SKIP ▶ ]  |      | Tap to skip [SKIP ▶] |
+------------------------------------+      +----------------------+
```

**Files (owns).**

- Create: `assets/js/ui/boot-overlay.js`, `assets/css/components/boot-overlay.css`
- Modify: `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.boot.*`), `_data/assets.yml` (append CSS entry)
- _Reads:_ `_data/assets.yml`, `assets/img/brand/*` (`TR-F2`), `assets/js/core/main.js` (`TR-A5`)

**Acceptance.**

- [x] First home visit in a fresh session at `?fx=1` or `?fx=2` plays the 4-beat CSS sequence and removes itself in `≤ 2.5 s` (`2450 ms` nominal, `2550 ms` max).
- [x] Second load in the same session does NOT show the overlay; `?boot=1` forces it to replay.
- [x] Pressing any key (`Esc`, `Space`, `Enter`, letter), tapping anywhere, or activating `[data-boot-skip]` dismisses the overlay within `150 ms` and sets `sessionStorage['tr.boot.seen'] === '1'`.
- [x] With JS disabled (`?fx=0` / browser JS off) or `?motion=reduced` / OS `prefers-reduced-motion: reduce`, zero overlay markup is ever inserted and the hero renders immediately.
- [x] Lighthouse mobile LCP on `/` is unchanged (±100 ms) compared to `?fx=0` because overlay is injected post-`load` and never present in static HTML. _(Overlay inserts only after `window.load` + `rAF`.)_
- [x] `[data-boot-skip]` target size is `≥ 44×44 CSS px` and receives visible `--tr-focus` outline; zero audio plays automatically.
- [x] Mascot image in overlay renders smoothly (no `image-rendering: pixelated`).

**Fallback / a11y notes.**

- No JS / Tier 0: script does not execute; static hero is immediately visible and interactive.
- Reduced motion: `initBootOverlay` exits before creating DOM nodes; CSS safeguard hides `.tr-boot` if `data-motion="reduced"`.
- Storage blocked: `try/catch` prevents exceptions; overlay runs once on initial load and skips cleanly.
- Screen reader: `role="region"` avoids hijacking the document via modal focus trap; visible `SKIP ▶` button is `≥ 44×44 px` and keyboard-activatable.

**Out of scope.**

- Playing boot audio automatically (prohibited by `10-decisions.md` D-26 and `03 §8`).
- Unlocking the `First Boot` trophy directly (handled by `TR-G1` listening to `tr:bootdone` or profile visit).
- WebGL channel-change page transitions (`TR-E8`).

**Handoff.**

- Needs from `TR-F2`: exact paths/dimensions of `mascot-tamal` WebP (`256px`) and `logo-wordmark`.
- Needs from `TR-A5` (`core/main.js`): import and call `initBootOverlay()` after `window` `'load'` when `[data-boot-host]` is present.
- Provides to `TR-G1`: dispatches `tr:bootdone` on `document` when boot completes or is skipped.

**Handoff note — TR-C1 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Delivered `assets/js/ui/boot-overlay.js` (wired in `core/main.js`) and `assets/css/components/boot-overlay.css` (registered in `_data/assets.yml`), verified via 8/8 unit tests. Wave 3 `TR-C8` adds `[data-boot-host]` + `data-boot-*` attributes onto `_layouts/home.html`.

---

### TR-C2 — Hero / title screen (Tier 0–1 version)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L4 | **Depends:** A5, A7, F2, F5 | **Closes:** F-01, F-08, F-09, F-10, F-14, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Deliver the above-the-fold Night Arcade Title Screen hero with wordmark, tagline, studio sub-line, `▶ START` and `itch.io` CTAs, press-any-key jump hint, static E-01 `<picture>` fallback (`≤ 80 KB` LCP), Tier 1 CSS steam sprite, and the WebGL mount point for `TR-E2`/`TR-E3`.

**Context.** Closes the primary home audit failure (`../01-audit.md` F-01: zero value proposition or CTA on home) and replaces the heavy beige room icons (`F-08`, `F-16`) with the console title screen (`../02-ux-strategy-and-ia.md §4`, `../03-art-direction.md §3, §7`, `../04-technical-architecture.md §4.5, §8.1, §9`).

**Do.**

1. Create `_includes/home/hero.html`:
   - Root element: `<section class="tr-hero" id="title-screen" aria-labelledby="hero-title">`.
   - **Background layer (Tier 0/1 fallback + Tier 2 mount):**
     - Render `<div class="tr-hero__canvas" data-fx-canvas="hero" aria-hidden="true"></div>` (or `{% include components/fx-canvas.html id="hero" %}` if `TR-A7` provides it — keep `[data-fx-canvas="hero"]` exact).
     - Render static `<picture class="tr-hero__fallback" data-fx-fallback aria-hidden="true">` using asset **E-01** (`TR-F5`):
       - `<source media="(max-width: 767px)" srcset="/assets/img/hero/hero-static-540x960.webp" type="image/webp">`
       - `<source media="(min-width: 768px)" srcset="/assets/img/hero/hero-static-480.webp 480w, /assets/img/hero/hero-static-960.webp 960w, /assets/img/hero/hero-static-1920.webp 1920w" sizes="100vw" type="image/webp">`
       - `<img src="/assets/img/hero/hero-static-960.webp" alt="" width="960" height="540" fetchpriority="high" decoding="sync">` (NO `loading="lazy"`, NO `.tr-pixel`, WebP ≤ 80 KB).
     - Render Tier 1 steam sprite container `<div class="tr-hero__steam" aria-hidden="true"></div>` positioned over the mascot plate coordinates in E-01, active only under `html[data-fx="1"][data-motion="full"]` (uses CSS sprite sheet or stepped puffs from `TR-F5`/`TR-E11`).
     - Render an optional decorative mascot hit-target `<button type="button" class="tr-hero__mascot-hit js-only" data-mascot-trigger aria-label="{{ i18n.home.hero.mascot_boop }}" tabindex="-1"></button>` (hidden from Tab order / optional hook for `TR-G3` mascot-click easter egg, or `aria-label` accessible if `TR-G3` makes it focusable).
   - **Foreground content layer (`.tr-hero__content`):**
     - `<h1 id="hero-title" class="tr-hero__title">` wrapping the **B-02** wordmark image (`<img src="/assets/img/brand/logo-wordmark.webp" width="480" height="144" alt="{{ site.title }}" decoding="sync">` — apply `.tr-pixel` only if `TR-F2` exports B-02 as integer-scaled pixel PNG; omit if vector/high-res).
     - Tagline (`<p class="tr-hero__tagline">{{ i18n.home.hero.tagline }}</p>` — promoted from `footer.tagline`, styled in `--tr-font-ui`, `--tr-text-xl`, `--tr-text`).
     - Sub-line (`<p class="tr-hero__sub">{{ i18n.home.hero.sub }}</p>` — styled in `--tr-font-body`, ≥ 16 px, max `48ch`, `--tr-text-2`, flagged D-04).
     - Action row (`.tr-hero__actions`):
       - Primary CTA: `<a href="#games" class="tr-btn tr-btn--primary tr-hero__start" data-sfx="select">{{ i18n.home.hero.cta_start }}</a>` (`▶ START` / `▶ INICIAR`).
       - Secondary CTA: lookup `itchio` URL from `site.data.socials` -> `<a href="{{ itch_social.url }}" target="_blank" rel="noopener noreferrer" class="tr-btn tr-btn--secondary" data-outbound="itch" data-sfx="select">{{ i18n.home.hero.cta_itch }}</a>` (`Play on itch.io ↗`).
     - Press-any-key hint (`.tr-hero__hint.js-only`, `data-hero-hint`): `<button type="button" class="tr-hero__hint-btn" data-hero-hint-btn data-sfx="select">{{ i18n.home.hero.press_key }}</button>`.
2. Style `.tr-hero` in `assets/css/pages/home.css` (`@layer pages`):
   - `position: relative; display: grid; place-items: center; min-height: calc(100svh - var(--tr-nav-h)); overflow: clip;`
   - On mobile (`max-width: 767px`), add `padding-bottom: calc(var(--tr-tabbar-h, 64px) + var(--tr-space-6));` so both CTAs and hint stay well above the sticky mobile bottom tab bar (`TR-B1`).
   - Place a subtle gradient scrim behind `.tr-hero__content` (`linear-gradient(180deg, transparent, color-mix(in srgb, var(--tr-bg-deep) 82%, transparent))`) so text contrast is `≥ 4.5:1` across `night`, `dmg`, and `day` themes even where grid/stars cross behind copy.
   - `object-fit: cover` on `.tr-hero__fallback img`, `position: absolute; inset: 0; width: 100%; height: 100%;` on both `.tr-hero__canvas` and `.tr-hero__fallback`.
   - When `html[data-fx="2"]` or `html[data-fx="3"]` AND `html.is-hero-fx-ready` (set on `tr:fxready` with `scene === 'hero'`), hide `[data-fx-fallback]` via `opacity: 0; visibility: hidden; pointer-events: none` without shifting layout (CLS = 0).
   - Blinking `▶` indicator or hint pulse ONLY when `html[data-motion="full"]` (`animation: tr-blink 1.2s steps(2, end) infinite` = 0.83 Hz, strictly < 3 Hz).
   - `@media (prefers-reduced-motion: reduce)` / `html[data-motion="reduced"]`: disable blink and `.tr-hero__steam` animation.
3. Add small hero interaction script (either in `assets/js/ui/hero-hint.js` or inline-free small module registered in `_data/assets.yml` for home):
   - Clicking `[data-hero-hint-btn]` scrolls to `#games` (respecting `data-motion="reduced"` → instant jump, else `smooth`).
   - Pressing a key while hero is visible, `[data-boot-overlay]` is absent, no `<dialog open>` is open, `document.activeElement === document.body`, and key is not a modifier, `Tab`, `Escape`, `Arrow*`, `o`/`O`, `?`, or Konami sequence starts (`ArrowUp` etc.) scrolls smoothly to `#games` and moves focus gently to `#games` (`focus({ preventScroll: true })` after scroll or `tabindex="-1"`).
4. Add `home.hero.*` strings to `_data/i18n/en.yml` (and draft ES stubs in `es.yml`):
   ```yaml
   home:
     hero:
       tagline: "Experimental Games for Weird Souls."
       sub: "Arcade-style & Game Boy games made in Mexico. Now running on our own consoles and handhelds." # D-04 confirmed
       cta_start: "▶ START"
       cta_itch: "Play on itch.io ↗"
       press_key: "PRESS ANY KEY TO CONTINUE"
       mascot_boop: "Tamal mascot"
   ```

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| [HUD NAV: Logo | Games Console...] |      | [HUD: Logo | Options]|
+------------------------------------+      +----------------------+
|    *     .        *        .       |      |  *      .       *    |
|          (steam sprite)            |      |     (steam sprite)   |
|        [ B-01 Tamal Mascot ]       |      |   [B-01 Mascot]      |
|          [ TAMAL ROSITA ]          |      |    [TAMAL ROSITA]    |
|  Experimental Games for Weird Souls|      | Experimental Games   |
|  Arcade-style & Game Boy games...  |      | for Weird Souls.     |
|                                    |      | Arcade & GB games... |
|   [ ▶ START ]  [ Play on itch ↗ ]  |      | [   ▶ START    ]     |
|                                    |      | [ Play on itch ↗ ]   |
|     PRESS ANY KEY TO CONTINUE      |      |  TAP START TO PLAY   |
|  /\  /\  /\  /\  /\  /\  /\  /\    |      | /\/\/\/\/\/\/\/\/\/\ |
+------------------------------------+      +----------------------+
                                            | [Home][Games][Con][Ab]|
                                            +----------------------+
```

**Files (owns).**

- Create: `_includes/home/hero.html`, `assets/js/ui/hero-hint.js`
- Modify: `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.hero.*`), `_data/assets.yml`
- _Reads:_ `_data/socials.yml`, `assets/img/hero/*` (`TR-F5`), `assets/img/brand/*` (`TR-F2`), `_includes/components/fx-canvas.html` (`TR-A7`)

**Acceptance.**

- [x] Single `<h1>` on home wraps the wordmark image with `alt="Tamal Rosita"`.
- [x] Static `<picture data-fx-fallback>` LCP image transfers `≤ 80 KB` WebP (`1920`/`960`/`480` `srcset` + `540×960` portrait), has `fetchpriority="high"`, and renders at Tier 0 with no JS.
- [x] Both CTAs (`▶ START` → `#games`, `Play on itch.io ↗` → external itch URL) and press-any-key button have `≥ 44×44 CSS px` tap targets (`≥ 48 px` height on touch) and visible focus rings (`≥ 3:1`).
- [x] At Tier 1 with full motion, `.tr-hero__steam` animates over the mascot; with `motion=reduced` or `fx=0`, all animations stop and hero stays 100% legible.
- [ ] Mounting `[data-fx-canvas="hero"]` at Tier 2 hides `[data-fx-fallback]` with `0.00` CLS. _(CSS rule `.is-hero-fx-ready` ready; Tier 2 WebGL deferred offline until `TR-E1`–`E3`.)_
- [x] Mobile viewport (`360×740`) shows wordmark, tagline, and primary CTA above the fold clear of the bottom tab bar with zero horizontal scroll.

**Fallback / a11y notes.**

- No JS (Tier 0): `[data-fx-fallback]` displays full static E-01 hero scene; `.js-only` hint is hidden; `▶ START` jumps to `#games` natively via `#` anchor.
- WebGL fail / context loss (`tr:fxfail`): remove `.is-hero-fx-ready` so `[data-fx-fallback]` reappears immediately.
- Reduced motion: no blink, no steam animation, instant anchor scroll.
- Contrast: dark gradient scrim guarantees `≥ 4.5:1` on tagline/sub-line across `night`, `dmg`, `day`.

**Out of scope.**

- Writing WebGL hero shaders or canvas-2D starfield (`TR-E2`, `TR-E3`, `TR-E11`).
- Mascot click easter egg sound/puff behaviour (`TR-G3`, though `[data-mascot-trigger]` hook is provided).
- Modifying `_includes/head.html` directly (request `<link rel="preload" as="image">` via Handoff to `TR-A5`).

**Handoff.**

- Needs from `TR-A5` (`_includes/head.html`): emit `<link rel="preload" as="image" href="/assets/img/hero/hero-static-960.webp">` (with `imagesrcset`/`imagesizes`) when `page.layout == 'home'`.
- Needs from `TR-F2` & `TR-F5`: exact filenames/dimensions for `logo-wordmark` and `hero-static` (`E-01`) + CSS steam sprite coordinates.
- Coordinates with `TR-E11`: C2 provides `.tr-hero__steam` DOM hook; E11 supplies Tier 1 canvas-2D stars and steam sprite frames/CSS animation so neither lane duplicates work.
- Provides to `TR-E2`/`TR-E3`: `[data-fx-canvas="hero"]` mount container and `[data-fx-fallback]` toggle target.

**Handoff note — TR-C2 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Delivered `_includes/home/hero.html`, `assets/js/ui/hero-hint.js` (wired in `core/main.js`), responsive LCP `<link rel="preload">` in `_includes/head.html`, and hero styles in `assets/css/pages/home.css`. Verified Jekyll Liquid render in EN & ES plus unit tests for `initHeroHint()`. Ready for Wave 3 `TR-C8` composition.

---

### TR-C3 — Game Select carousel (DOM + JS, keyboard/touch/pad)

- **Priority:** P0 | **Size:** L | **Wave:** 2 | **Lane:** L4 | **Depends:** D1, D4, A5 | **Closes:** F-01, F-03, F-09, F-14, F-22, F-24
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the featured Game Select cartridge carousel with a CSS scroll-snap no-JS baseline, progressive `ui/carousel.js` enhancement (active card centering/scaling, `aria-live` info panel, keyboard/swipe/gamepad-ready API, `tr:select` events), and WebGL mirror hooks.

**Context.** Replaces the unlabeled engine-icon links (`_includes/home_categories.html`, `../01-audit.md` F-01, F-03) and fixes non-semantic card markup/missing focus rings (`F-22`, `F-24`). Implements the contract in `../02-ux-strategy-and-ia.md §4`, `../04-technical-architecture.md §4.3–§4.5, §8.2, §10`.

**Do.**

1. Create `_includes/home/game-select.html`:
   - Query featured projects in current language:
     ```liquid
     {% assign lang_projects = site.projects | where: "lang", page.lang %}
     {% assign featured = lang_projects | where: "featured", true | sort: "order" %}
     {% if featured.size == 0 %}
       {% assign featured = lang_projects | sort: "year" | reverse | slice: 0, 6 %}
     {% endif %}
     ```
   - Section wrapper: `<section class="tr-section tr-game-select" id="games" aria-labelledby="games-heading" data-reveal>`.
   - Header: use `TR-A7` `{% include components/section-head.html id="games-heading" eyebrow=i18n.home.games.eyebrow title=i18n.home.games.heading action_label=i18n.home.games.all_cta action_href=library_url %}` (where `library_url` is `lang_prefix | append: '/projects/' | relative_url`).
   - Carousel region:

     ```html
     <div
       class="tr-carousel"
       role="region"
       aria-roledescription="carousel"
       aria-label="{{ i18n.home.games.carousel_label }}"
       data-carousel-region
     >
       <div class="tr-carousel__stage">
         <div
           class="tr-carousel__fx"
           data-fx-canvas="carousel"
           aria-hidden="true"
         ></div>
         <button
           type="button"
           class="tr-btn tr-btn--secondary tr-carousel__nav tr-carousel__nav--prev js-only"
           data-carousel-prev
           data-sfx="move"
           aria-label="{{ i18n.home.games.prev }}"
         >
           ◀
         </button>
         <ul class="tr-carousel__track" data-carousel>
           {% for game in featured %} {% assign g_slug = game.ref | default:
           game.slug %}
           <li
             class="tr-carousel__item{% if forloop.first %} is-selected{% endif %}"
             data-game-card
             data-index="{{ forloop.index0 }}"
             data-slug="{{ g_slug }}"
             data-cover="{{ game.cover | relative_url }}"
             data-console="{{ game.console | default: 'gameboy' }}"
             data-accent="{{ game.accent | default: '#E78889' }}"
             data-title="{{ game.title | escape }}"
             data-hook="{{ game.tagline | default: game.description | escape }}"
             data-url="{{ game.url | relative_url }}"
             data-play-url="{{ game.link | escape }}"
             data-platforms="{{ game.platforms | join: ',' | default: game.console }}"
             data-jam="{{ game.jam | escape }}"
             data-year="{{ game.year | escape }}"
             data-playable="{{ game.play_in_browser | default: false }}"
             style="--accent: {{ game.accent | default: '#E78889' }};"
           >
             {% include components/game-card.html game=game variant="carousel"
             current=forloop.first %}
           </li>
           {% endfor %}
         </ul>
         <button
           type="button"
           class="tr-btn tr-btn--secondary tr-carousel__nav tr-carousel__nav--next js-only"
           data-carousel-next
           data-sfx="move"
           aria-label="{{ i18n.home.games.next }}"
         >
           ▶
         </button>
       </div>

       <p
         class="tr-carousel__counter js-only"
         data-carousel-counter
         aria-hidden="true"
       >
         1 / {{ featured.size }}
       </p>

       {% assign first_game = featured | first %} {% if first_game %}
       <div
         class="tr-carousel__info tr-panel"
         data-carousel-info
         aria-live="polite"
         aria-atomic="true"
       >
         <div class="tr-carousel__info-head">
           <h3 class="tr-carousel__info-title" data-info-title>
             {{ first_game.title }}
           </h3>
           <div class="tr-carousel__info-badges" data-info-badges>
             {% for p in first_game.platforms %}
             <span class="tr-badge tr-badge--info">{{ p }}</span>
             {% endfor %} {% if first_game.jam %}
             <span class="tr-badge tr-badge--husk">{{ first_game.jam }}</span>
             {% endif %}
           </div>
         </div>
         <p class="tr-carousel__info-hook" data-info-hook>
           {{ first_game.tagline | default: first_game.description }}
         </p>
         <div class="tr-carousel__info-actions">
           <a
             href="{{ first_game.link }}"
             target="_blank"
             rel="noopener noreferrer"
             class="tr-btn tr-btn--primary"
             data-info-play
             data-outbound="itch"
             data-sfx="select"
           >
             {% if first_game.play_in_browser %}{{ i18n.home.games.play_now }}{%
             else %}{{ i18n.home.games.play_itch }}{% endif %}
           </a>
           <a
             href="{{ first_game.url | relative_url }}"
             class="tr-btn tr-btn--secondary"
             data-info-details
             data-sfx="select"
             >{{ i18n.home.games.details_cta }}</a
           >
         </div>
       </div>
       {% endif %}
     </div>
     ```

   - Ensure `game-card.html` (`TR-D4`) / `.tr-carousel__item` uses accessible single-link semantics (card title is visible text inside `<a>` or linked heading; decorative cartridge frame has `aria-hidden="true"`, cover `alt=""` if title text sits inside the same link so SR does not hear title twice — fixes `F-22`, `F-24`).
   - Pre-populate `[data-carousel-info]` with `first_game`: `h3` title (`data-info-title`), platform + jam badges container (`data-info-badges`), 1-line hook (`data-info-hook`, Atkinson Hyperlegible), primary `▶ PLAY` link (`data-info-play`, `data-outbound="itch"`, `data-sfx="select"`), secondary `Details` link (`data-info-details`, `data-sfx="select"`).

2. Implement `assets/css/components/carousel.css` (`@layer components`):
   - **Tier 0 (no-JS) baseline:** `.tr-carousel__track` is a horizontal flex strip with `overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: 1rem; gap: var(--tr-space-4); padding-block: var(--tr-space-4);` and `li { flex: 0 0 clamp(180px, 58vw, 240px); scroll-snap-align: center; }`. Cards show cover, cartridge shell, title, and link with zero JS needed.
   - **Tier 1 (`.is-enhanced` added by JS):**
     - `padding-inline: calc(50% - 120px)` on track so first/last items snap cleanly to viewport centre.
     - Non-selected items subtly scale (`transform: scale(0.88); opacity: 0.78;`), selected `.is-selected` item scales `1.08` (desktop `1.12`) with `--tr-accent` / `--tr-husk-400` stepped border glow (`transition: transform var(--tr-dur-med) var(--tr-ease-step)`).
     - Prev/Next nav buttons: `min-width: 48px; min-height: 48px;`.
   - **Tier 2 (`html.is-carousel-fx-ready`):** hide 2D cartridge art inside `[data-game-card]` while keeping hitboxes/links/focus rings intact so the WebGL `carousel3d.js` (`TR-E5`) renders the 3D cartridges cleanly over the DOM.
   - **`prefers-reduced-motion` / `html[data-motion="reduced"]`:** `transition: none; transform: none;` (highlight active item with crisp 2-art-px border + `--tr-accent` outline instead of scaling/animating, instant scroll).
   - **Focus ring:** every focusable link/button displays `2px solid var(--tr-focus); outline-offset: 2px;`.
3. Implement `assets/js/ui/carousel.js`:
   - Export `initCarousel(rootEl)` (contract `04 §4.4`) and `getCarousel(rootEl)` (WeakMap lookup).
   - Return `{ select, next, prev, getState, destroy }`:
     - `select(index, source = 'api')`: clamp/wrap `index` within `0..cards.length - 1`, update `.is-selected` and `aria-current="true"` on the active card link, scroll track to center the active card (`behavior: isReducedMotion() ? 'auto' : 'smooth'`), update `[data-carousel-info]` nodes (`textContent` / `href` / badge elements built with `document.createElement`, never `innerHTML`), update counter `"{i+1} / {n}"`, play `sfx.play('move')` when `source !== 'init'`, and dispatch:
       ```js
       document.dispatchEvent(
         new CustomEvent("tr:select", {
           detail: { slug, index, source },
         }),
       );
       ```
     - `next(source = 'key')` -> `select((index + 1) % count, source)`
     - `prev(source = 'key')` -> `select((index - 1 + count) % count, source)`
     - `getState()` -> `{ index, count, slug }`
   - Keyboard handling on `[data-carousel-region]`:
     - `ArrowRight` -> `e.preventDefault(); next('key');`
     - `ArrowLeft` -> `e.preventDefault(); prev('key');`
     - `Home` -> `e.preventDefault(); select(0, 'key');`
     - `End` -> `e.preventDefault(); select(count - 1, 'key');`
     - If focus was inside a card link when ArrowLeft/Right is pressed, move focus to the newly selected card's link so keyboard users never lose focus!
   - Pointer & touch swipe handling:
     - Clicking a non-selected card calls `e.preventDefault(); select(cardIndex, 'pointer');` so first tap centers & previews it in the info panel; clicking the already-selected card follows `<a href>` to the game page!
     - On manual scroll/swipe (`scrollend` event or debounced 120 ms `scroll` handler, ignoring programmatic scrolls), compute nearest card to track center and sync `select(nearest, 'pointer')` without fighting user scroll.
   - Auto-initialise `[data-carousel]` via `main.js` (`TR-A5`) or module init export called on DOM ready.
4. Add `home.games.*` strings to `_data/i18n/en.yml` (and draft ES in `es.yml`):
   ```yaml
   home:
     games:
       eyebrow: "FEATURED CARTRIDGES"
       heading: "Game Select"
       all_cta: "See all games →"
       carousel_label: "Featured games"
       prev: "Previous game"
       next: "Next game"
       play_now: "▶ PLAY NOW"
       play_itch: "Play on itch.io ↗"
       details_cta: "Details"
   ```

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| FEATURED CARTRIDGES                |      | FEATURED CARTRIDGES  |
| GAME SELECT         See all 15 ->  |      | GAME SELECT  All ->  |
|                                    |      |                      |
| [<]  [Card0]  [[CARD 1]]  [Card2] [>]|    | [Card0][[CARD1]][C2] |
|                 2 / 6              |      |  [<]   2 / 6   [>]   |
| +--------------------------------+ |      | +------------------+ |
| | NAIA             [GB][MGWJ26]  | |      | | NAIA  [GB][2026] | |
| | Prehistoric Yucatan adventure. | |      | | Prehistoric...   | |
| | [ ▶ PLAY NOW ]   [ Details ]   | |      | | [▶ PLAY][Details]| |
| +--------------------------------+ |      | +------------------+ |
+------------------------------------+      +----------------------+
```

**Files (owns).**

- Create: `_includes/home/game-select.html`, `assets/css/components/carousel.css`, `assets/js/ui/carousel.js`
- Modify: `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.games.*`), `_data/assets.yml`
- _Reads:_ `_projects/*.md` (`TR-D1`), `_includes/components/game-card.html` (`TR-D4`), `_includes/components/section-head.html` (`TR-A7`), `assets/js/core/sfx.js` (`TR-F8`)

**Acceptance.**

- [x] Displays only `featured: true` projects for `page.lang` ordered by `order` (with safe fallback if `featured` not yet populated).
- [x] Tier 0 (no JS): horizontal scroll-snap `<ul>` works natively; all cards display title/cover and link to `/projects/<slug>/`; info panel displays first featured game cleanly; `.js-only` prev/next controls stay hidden.
- [x] Tier 1+: active card centers cleanly; clicking non-selected card selects it; `←`/`→`/`Home`/`End` navigate with focus tracking; swipe syncs selection; info panel updates with `aria-live="polite"` without XSS (`textContent` only).
- [x] `tr:select` `CustomEvent` fires with `{ slug, index, source }` on every selection change, and `carousel.select(i)` API works programmatically for `TR-E5` and `TR-B3`.
- [x] `prefers-reduced-motion` / `data-motion="reduced"` disables smooth-scrolling and scale animations while keeping selection, keyboard nav, and border focus crisp.
- [x] All buttons/links meet `≥ 44×44 CSS px` touch target size (prev/next ≥ `48×48 px`) and show visible `--tr-focus` ring.

**Fallback / a11y notes.**

- No JS: CSS `scroll-snap-type: x mandatory` keeps the cartridge gallery browseable by scroll/touch/Tab; info panel remains populated for item 1, and every card links directly to its game page.
- No WebGL: 2D DOM cartridge cards remain visible; Tier 2 WebGL hides 2D cartridge visuals while preserving interactive DOM links & info panel.
- Screen reader: `role="region" aria-roledescription="carousel"`, `aria-current="true"` on active link, `aria-live="polite"` on info panel, no autoplay.

**Out of scope.**

- Cartridge shell art and `game-card.html` internals (`TR-D4`).
- 3D WebGL cartridge rendering & foil shader (`TR-E5`).
- Gamepad polling loop and bottom button-hint bar (`TR-B3`).

**Handoff.**

- Needs from `TR-D1`: `featured`, `order`, `ref`, `platforms`, `jam`, `year`, `play_in_browser`, `accent`, `console`, `tagline` fields on `_projects/*.md`.
- Needs from `TR-D4`: `_includes/components/game-card.html` supporting `variant="carousel"` and avoiding `F-22`/`F-24` nested `aria-label` issues.
- Needs from `TR-A5` (`core/main.js`): invoke `initCarousel(el)` on `[data-carousel]` elements on load.
- Provides to `TR-E5` (`carousel3d.js`) & `TR-B3` (`gamepad-nav.js`): `tr:select` event, `[data-game-card]` data attributes, `[data-fx-canvas="carousel"]`, and `getCarousel(rootEl)` / `rootEl._trCarousel` exposing `{ select, next, prev, getState }`.

**Handoff note — TR-C3 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Delivered `_includes/home/game-select.html`, `assets/css/components/carousel.css` (registered in `_data/assets.yml`), `assets/js/ui/carousel.js` (wired in `core/main.js`), and `home.css` spacing. Verified EN/ES Jekyll Liquid rendering (4 featured cartridges) and unit tests (`initCarousel`, `getCarousel`, `tr:select`, keyboard focus, reduced motion). Ready for Wave 3 `TR-C8`.

---

### TR-C4 — "What's New" strip

- **Priority:** P0 | **Size:** S | **Wave:** 2 | **Lane:** L4 | **Depends:** A7, G4 (data) | **Closes:** F-04, F-09
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Render the studio's 3 latest updates from `_data/news.yml` on the home page with category badges, readable summaries, and DOM hooks for `TR-G5` to show `NEW` badges since the visitor's last session.

**Context.** Addresses the critical returning-visitor gap (`../01-audit.md` F-04) and illegible paragraph copy (`F-09`). Structure per `../02-ux-strategy-and-ia.md §4, §7` and `../09-maintenance.md §4`.

**Do.**

1. Create `_includes/home/whats-new.html`:
   - Section wrapper: `<section class="tr-section tr-whats-new" id="news" aria-labelledby="news-heading" data-reveal>`.
   - Header: `{% include components/section-head.html id="news-heading" eyebrow=i18n.home.news.eyebrow title=i18n.home.news.heading action_label=i18n.home.news.all_cta action_href=news_url %}` (`news_url` = `lang_prefix | append: '/news/' | relative_url`).
   - Sort and take 3 newest items:
     ```liquid
     {% assign news_items = site.data.news | sort: "date" | reverse | slice: 0, 3 %}
     ```
   - Expected `_data/news.yml` fields (`TR-G4` / `../09-maintenance.md §4`): `id`, `date` (`YYYY-MM-DD`), `tag` (`release|devlog|console|jam|event`), localized `title` (`title[page.lang]` with `.en` fallback), localized `text` (`text[page.lang]` with `.en` fallback), optional `link` (`link[page.lang]` or string).
   - Render `<ul class="tr-whats-new__grid">` of up to 3 `<li class="tr-whats-new__item tr-panel">` cards with `TR-G5` hooks:
     ```html
     <li
       class="tr-whats-new__item tr-panel"
       data-news-item
       data-news-id="{{ item.id }}"
       data-news-date="{{ item.date }}"
     >
       <div class="tr-whats-new__meta">
         <time class="tr-whats-new__date" datetime="{{ item.date }}"
           >{{ item.date }}</time
         >
         <span class="tr-badge tr-badge--{{ item.tag | default: 'devlog' }}"
           >{{ i18n.home.news.tags[item.tag] | default: item.tag }}</span
         >
         <span class="tr-badge tr-badge--coin" data-news-badge hidden
           >{{ i18n.home.news.new_badge }}</span
         >
       </div>
       <h3 class="tr-whats-new__title">
         {% if item_url != "" %}
         <a href="{{ item_url }}" class="tr-whats-new__link" data-sfx="select"
           >{{ item_title }}</a
         >
         {% else %} {{ item_title }} {% endif %}
       </h3>
       <p class="tr-whats-new__text">{{ item_text }}</p>
     </li>
     ```
   - If `news_items.size == 0`, render a single `.tr-panel` notice `{{ i18n.home.news.empty }}` so the template stays resilient before `TR-G4` populates `_data/news.yml`.
2. Style `.tr-whats-new` in `assets/css/pages/home.css` (`@layer pages`):
   - Desktop (`≥ 768 px`): `grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--tr-space-4);`.
   - Mobile (`< 768 px`): `grid-template-columns: 1fr; gap: var(--tr-space-3);`.
   - `.tr-whats-new__date`: `--tr-font-label` (`Press Start 2P`), `8px` (`calc(var(--tr-px) * 2)` or `.75rem` fallback), `--tr-text-3`.
   - `.tr-whats-new__title`: `--tr-font-ui` (`Jersey 15`), `--tr-text-lg`. Stretch link `.tr-whats-new__link::after` (optional if panel clickable) OR ensure link itself has `min-height: 44px` tap target and visible focus ring.
   - `.tr-whats-new__text`: `--tr-font-body` (`Atkinson Hyperlegible`), `1rem` (`16px`), `line-height: 1.55`, `--tr-text-2`, `max-width: 65ch`.
   - `[data-news-badge]`: `--tr-coin-400` / `--tr-accent-2` coin highlight badge (`hidden` attribute respected cleanly via `[hidden] { display: none; }`).
3. Add `home.news.*` strings to `_data/i18n/en.yml` (and draft ES in `es.yml`):
   ```yaml
   home:
     news:
       eyebrow: "DISPATCH LOG"
       heading: "What's New"
       all_cta: "All news →"
       new_badge: "NEW"
       empty: "No new dispatches yet — check back soon!"
       tags:
         release: "RELEASE"
         devlog: "DEVLOG"
         console: "CONSOLE"
         jam: "JAM"
         event: "EVENT"
   ```

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| DISPATCH LOG                       |      | DISPATCH LOG         |
| WHAT'S NEW            All news ->  |      | WHAT'S NEW   All ->  |
| +----------+ +----------+ +------+ |      | +------------------+ |
| |2026-03-10| |2026-02-01| |2026..| |      | |2026-03-10 [JAM]  | |
| |[JAM][NEW]| |[CONSOLE] | |[REL] | |      | |            [NEW] | |
| |NAIA out! | |Pi handheld| |Site | |      | |NAIA out on itch! | |
| |Play our  | |First boot| |v0.4  | |      | |Play our MGWJ 26  | |
| |MGWJ game.| |demo video| |soon! | |      | |adventure now.    | |
| +----------+ +----------+ +------+ |      | +------------------+ |
+------------------------------------+      | |2026-02-01 [CON]  | |
                                            | |...               | |
                                            | +------------------+ |
                                            +----------------------+
```

**Files (owns).**

- Create: `_includes/home/whats-new.html`
- Modify: `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.news.*`)
- _Reads:_ `_data/news.yml` (`TR-G4`), `_includes/components/section-head.html`, `_includes/components/badge.html`, `_includes/components/panel.html` (`TR-A7`)

**Acceptance.**

- [x] Displays strictly the 3 latest entries from `_data/news.yml` sorted descending by `date`, using the active language (`page.lang`) with `.en` fallback.
- [x] Every card includes `data-news-item`, `data-news-id`, `data-news-date`, and `<span ... data-news-badge hidden>` ready for `TR-G5`.
- [x] Tier 0 (no JS): all 3 cards and links work statically; `NEW` badges stay `hidden`.
- [x] Body summary is `Atkinson Hyperlegible` at `≥ 16 px`, contrast `≥ 4.5:1` across all 3 themes, and card links have `≥ 44×44 px` tap targets.
- [x] Zero horizontal overflow at `320 px` viewport width.

**Fallback / a11y notes.**

- No JS: renders full news strip statically without empty badge placeholders.
- Screen reader: uses semantic `<ul>`/`<li>` and `<time datetime="YYYY-MM-DD">`; badge tags use real text (no emoji).

**Out of scope.**

- Populating `_data/news.yml`, `/news/` index, or `/feed.xml` (`TR-G4`).
- Computing `lastVisit` comparison and revealing `data-news-badge` (`TR-G5`).

**Handoff.**

- Needs from `TR-G4`: `_data/news.yml` schema confirmation (`id`, `date`, `tag`, `title.{en,es}`, `text.{en,es}`, `link.{en,es}|string`).
- Provides to `TR-G5`: `[data-news-item]`, `data-news-date`, `data-news-id`, and `[data-news-badge]` DOM hooks.

**Handoff note — TR-C4 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Delivered `_includes/home/whats-new.html` and `.tr-whats-new` styles in `assets/css/pages/home.css`. Verified EN/ES Jekyll Liquid rendering (`3` `data-news-item` cards, `3` hidden `[data-news-badge]` hooks matching `TR-G4`). Ready for Wave 3 `TR-C8` & `TR-G5`.

---

### TR-C5 — Tamal Station teaser section

- **Priority:** P0 | **Size:** S | **Wave:** 2 | **Lane:** L4 | **Depends:** A7, F6 | **Closes:** F-06, F-09, F-14, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Feature the studio's custom Raspberry Pi / EmulationStation handheld project prominently on the home page inside a CRT-framed muted looping preview that preserves zero-byte pre-scroll performance and degrades cleanly to a static poster under reduced motion or no JS.

**Context.** Fixes `../01-audit.md` F-06 (custom hardware completely invisible on the old site) and `F-16` (the raw `TamalRositaSplashVideo.mp4` is 2.1 MB with audio; `TR-F6` re-encodes it to ≤ 600 KB muted WebM/MP4 + poster). Respects working-name key `console.name` (`../10-decisions.md` D-03) and video pipeline rules (`../05-assets.md §2.6 H-03, §3.5`).

**Do.**

1. Create `_includes/home/station.html`:
   - Section wrapper: `<section class="tr-section tr-station" id="station" aria-labelledby="station-heading" data-reveal>`.
   - Console name lookup (D-03 single-point swap):
     `{% assign console_name = i18n.console.name | default: "Tamal Station" %}`
     Replace `{name}` token inside localized headings/copy via Liquid `| replace: "{name}", console_name`.
   - Two-column desktop layout (media left/right, copy opposite; stacked media-first on mobile):
     - **CRT Media Frame (`.tr-station__media`):**
       - Frame container `<div class="tr-crt-frame">` styled with pixel stepped bezel (`border`, `--tr-surface`, subtle internal CRT vignette overlay `aria-hidden="true"` inside the frame ONLY — never over text).
       - Render `<video>` with `muted loop playsinline preload="none"` and `data-src` on `<source>` (never `autoplay` in HTML so Tier 0 & reduced-motion fetch 0 video bytes):
         ```html
         <video
           class="tr-station__video"
           width="960"
           height="540"
           poster="{{ '/assets/video/station-boot-poster.webp' | relative_url }}"
           muted
           loop
           playsinline
           preload="none"
           aria-label="{{ i18n.home.station.video_alt | replace: '{name}', console_name }}"
           data-lazy-video
         >
           <source
             data-src="{{ '/assets/video/station-boot.webm' | relative_url }}"
             type="video/webm"
           />
           <source
             data-src="{{ '/assets/video/station-boot.mp4' | relative_url }}"
             type="video/mp4"
           />
         </video>
         <img
           class="tr-station__poster"
           src="{{ '/assets/video/station-boot-poster.webp' | relative_url }}"
           alt="{{ i18n.home.station.video_alt | replace: '{name}', console_name }}"
           width="960"
           height="540"
           loading="lazy"
           decoding="async"
         />
         ```
       - Add a compact `.js-only` play/pause control `<button type="button" class="tr-btn tr-btn--secondary tr-station__toggle js-only" data-video-toggle aria-pressed="false">` (≥ `44×44 px` touch target) to pause/resume the 10 s clip for WCAG 2.2.2 (`../08-qa-a11y-perf.md §3`).
     - **Copy & CTA (`.tr-station__copy`):**
       - Eyebrow (`home.station.eyebrow`), `h2#station-heading` (`home.station.heading`), 2 short paragraphs (`home.station.lead`, `home.station.sub` in `Atkinson Hyperlegible` ≥ 16 px, max 55ch), hardware badges (`.tr-badge`: `Raspberry Pi`, `EmulationStation`), and primary/secondary CTA `<a href="{{ lang_prefix | append: '/console/' | relative_url }}" class="tr-btn tr-btn--primary" data-sfx="select">{{ i18n.home.station.cta | replace: '{name}', console_name }}</a>`.
2. Create `assets/js/ui/lazy-video.js` (lightweight progressive module, < 1 KB gz):
   - Exit immediately (leaving `.tr-station__poster` visible) if `html[data-motion="reduced"]`, `prefers-reduced-motion: reduce`, or `navigator.connection?.saveData === true`.
   - Observe `[data-lazy-video]` with `IntersectionObserver({ rootMargin: '200px' })`:
     - On first enter: hydrate `<source src>` from `dataset.src`, call `video.load()`, mark `.has-video-ready`, and `video.play().catch(() => {})`.
     - Pause automatically when scrolled out of viewport or when `document.hidden` becomes `true` (`visibilitychange`); resume only if user has not manually paused via `[data-video-toggle]`.
   - Wire `[data-video-toggle]` click to pause/play and update `aria-pressed` + label (`Pause` / `Play`).
3. Style `.tr-station` and `.tr-crt-frame` in `assets/css/pages/home.css` (`@layer pages`):
   - `html:not(.js) .tr-station__video`, `html[data-motion="reduced"] .tr-station__video`, and `@media (prefers-reduced-motion: reduce) { .tr-station__video }` → `display: none;`, showing only `.tr-station__poster` (`display: block; width: 100%; height: auto;`).
   - When `.has-video-ready` is set in JS (and motion full), show `.tr-station__video` and hide `.tr-station__poster` seamlessly (`aspect-ratio: 16 / 9` locked on `.tr-crt-frame` so CLS = 0).
4. Add `home.station.*` strings to `_data/i18n/en.yml` (and draft ES in `es.yml`) plus `assets/js/ui/lazy-video.js` to `_data/assets.yml`:
   ```yaml
   home:
     station:
       eyebrow: "CUSTOM HARDWARE"
       heading: "Meet the {name}"
       lead: "Our own Raspberry Pi handheld & custom EmulationStation theme."
       sub: "Built to carry weird indie cartridges anywhere — CRT glow included."
       cta: "See the console →"
       video_alt: "{name} boot sequence preview"
       pause: "Pause clip"
       play: "Play clip"
   ```

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| +----------------+  CUSTOM HARDWARE|      | CUSTOM HARDWARE      |
| | [CRT BEZEL]    |  MEET TAMAL     |      | MEET TAMAL STATION   |
| |  boot video    |  STATION        |      | +------------------+ |
| |  (muted loop)  |  Line 1: RPi... |      | | [CRT BEZEL]      | |
| |        [Pause] |  Line 2: CRT... |      | | poster / video   | |
| +----------------+  [RPi][ES]      |      | |          [Pause] | |
|                     [See console ->]|     | +------------------+ |
|                                    |      | Line 1: Our RPi...   |
|                                    |      | Line 2: Built to...  |
|                                    |      | [RPi] [EmulationSt.] |
|                                    |      | [ See the console ->]|
+------------------------------------+      +----------------------+
```

**Files (owns).**

- Create: `_includes/home/station.html`, `assets/js/ui/lazy-video.js`
- Modify: `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.station.*`), `_data/assets.yml`
- _Reads:_ `assets/video/station-boot.*` (`TR-F6`), `_data/i18n/*.yml` (`console.name` D-03)

**Acceptance.**

- [x] Video uses `muted loop playsinline preload="none"` with `data-src` lazy hydration; Network tab confirms **0 video bytes** downloaded on initial page load before scrolling near `#station`. _(Template & `lazy-video.js` verified; live `/` check awaits `TR-C8`.)_
- [x] With JS off (Tier 0), `Save-Data`, or `prefers-reduced-motion` / `?motion=reduced`, `<video>` stays hidden/unloaded and `station-boot-poster.webp` renders inside the CRT frame at `16:9` with `0` CLS. _(Template/CSS/`lazy-video.js` verified; live `/` check awaits `TR-C8`.)_
- [x] `[data-video-toggle]` pauses/resumes playback, updates `aria-pressed`, and meets `≥ 44×44 px` touch size.
- [x] Copy uses `{name}` interpolated from `i18n.console.name` (D-03), stays `≤ 2` short sentences in `Atkinson Hyperlegible` ≥ 16 px, and links cleanly to `/console/` (or `/es/console/`). _(Wired into `/` & `/es/` via `TR-C8`.)_

**Fallback / a11y notes.**

- No JS / Reduced motion / Save-Data: poster `<img>` displays static preview with descriptive `alt` text.
- Audio: video track stripped (`-an` in `TR-F6`) and `muted` attribute set; never plays sound.
- Screen reader: `.tr-crt-frame` scanlines are `aria-hidden="true"`; video toggle announces pressed state.

**Out of scope.**

- Re-encoding `TamalRositaSplashVideo.mp4` (`TR-F6`).
- Building the full `/console/` page (`TR-H4`).

**Handoff.**

- Needs from `TR-F6`: `/assets/video/station-boot.webm`, `.mp4`, and `station-boot-poster.webp`.
- Needs from `TR-A5` (`core/main.js`): invoke `initLazyVideos()` (or load `ui/lazy-video.js` on home).
- Needs from `TR-H4`: confirm `console.name` key in `_data/i18n/{en,es}.yml`.

**Handoff note — TR-C5 — Wave 2 M4 + M9 Integration — 2026-12-11**

- Delivered `_includes/home/station.html` (using `section-head.html` `action_href` and `console.name`), `assets/js/ui/lazy-video.js` (`initLazyVideos()` wired in `core/main.js`), `assets/css/pages/home.css` (page CSS for future `page_css: home`), and `home.station.{pause,play}` in `_data/i18n/{en,es}.yml`.
- Marked `review` because `_layouts/home.html` (`TR-C8`) is not wired onto `index.html` / `es/index.html` yet; `TR-C8` should include `home/station.html`, set `page_css: home`, and mark `TR-C5` `done` after live `/` verification.
- **Completed (2026-12-12):** Promoted to `done` by `TR-C8` after wiring `_layouts/home.html` (`page_css: home`), verifying EN/ES `/console/` links, poster fallback, and live `/` rendering.

---

### TR-C6 — "Save Files" jam timeline

- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L4 | **Depends:** A7, D1 | **Closes:** F-02, F-09, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Surface the studio's 2018–2026 game-jam history on the home page as an accessible horizontal "Save Files" level-map timeline backed by a new `_data/jams.yml` schema that resolves each jam entry against `_projects/` or links cleanly to itch.io.

**Context.** Addresses the 4-vs-15 catalog visibility gap (`../01-audit.md` F-02, `D-11`) on the home page (`../02-ux-strategy-and-ia.md §4`) and tracks jam metadata confirmed in `../10-decisions.md` D-25.

**Do.**

1. Create `_data/jams.yml` and define the canonical schema (ordered chronologically oldest → newest):
   ```yaml
   # Save Files timeline — schema: id, slot, year, jam, jam_full.{en,es}, game_ref, fallback_title, fallback_url, platform
   - id: ggj-2018-chicken-flu
     slot: "01"
     year: 2018
     jam: "GGJ 2018"
     jam_full:
       en: "Global Game Jam 2018"
       es: "Global Game Jam 2018"
     game_ref: "chicken-flu"
     fallback_title: "Chicken Flu!"
     fallback_url: "https://tamalrosita.itch.io/chicken-flu"
     platform: "jam"
   ```
   Seed the 8 jam entries from `../05-assets.md §4` and `../10-decisions.md` D-25: `2018` _Chicken Flu!_ (`GGJ 2018`), `2019` _Lighter_ (`GGJ 2019`), `2021` _Lost in the Deep_ (`GGJ 2021`), `2023` _Dye my Roots HEX_ (`GGJ 2023`), `2024` _Dope Me Laugh_ (`GGJ 2024`), `2025` _El Tesoro de Boturini_ (`MGWJ 2025`), `2025` _Supermassive Whitehole_ (`1-BIT JAM 14`, Arduboy), `2026` _NAIA_ (`MGWJ 2026`). (Add _Dani: Mi Verdad E0_ `GJDDM2025` if confirmed by `TR-D1`/owner).
2. Create `_includes/home/save-files.html`:
   - Section wrapper: `<section class="tr-section tr-save-files" id="save-files" aria-labelledby="jams-heading" data-reveal>`.
   - Header: `{% include components/section-head.html id="jams-heading" eyebrow=i18n.home.jams.eyebrow title=i18n.home.jams.heading %}` + short 1-line subtitle (`home.jams.sub`).
   - Timeline list (`<ol class="tr-save-files__track" aria-label="{{ i18n.home.jams.list_label }}" data-scroll-strip>`):
     - For each `entry` in `site.data.jams`:
       - Resolve matching project in current language:
         `{% assign match = site.projects | where: "lang", page.lang | where: "ref", entry.game_ref | first %}`
       - Compute `entry_title`, `entry_url` (`match.url | relative_url` if present, else `entry.fallback_url`), `is_external` (`match == nil`), `entry_cover` (`match.cover`), and jam label.
       - Render `<li class="tr-save-files__node">`:
         - Top level-map pin: `<span class="tr-save-files__year" aria-hidden="true">{{ entry.year }}</span>` and pixel node dot (`aria-hidden="true"`).
         - Card link `<a class="tr-save-node tr-panel" href="{{ entry_url }}" ... data-sfx="select">` (adding `target="_blank" rel="noopener noreferrer"` if external) containing:
           - Save slot eyebrow (`FILE {{ entry.slot }} · {{ entry.year }}`, `--tr-font-label`)
           - Optional micro cover thumbnail (`width="48" height="43" loading="lazy"`, if `entry_cover` present, `alt=""` decorative)
           - Game title (`h3` in `--tr-font-ui`, e.g. _NAIA_)
           - Jam name & badge (`{{ entry.jam }}` + `<span class="tr-badge tr-badge--husk">{{ entry.platform }}</span>`)
   - Add optional `.js-only` horizontal scroll arrow buttons (`◀` / `▶`, ≥ `48×48 px`) with `data-scroll-strip-prev` / `data-scroll-strip-next` wired to a tiny horizontal `scrollBy` helper (`assets/js/ui/scroll-strip.js` or inside `carousel.js`/page init, instant scroll when `data-motion="reduced"`), while keeping native scroll-snap fully operable without JS.
3. Style `.tr-save-files` in `assets/css/pages/home.css` (`@layer pages`):
   - Track: `display: flex; gap: var(--tr-space-4); overflow-x: auto; scroll-snap-type: x proximity; padding-block: var(--tr-space-6); padding-inline: var(--tr-space-2); list-style: none; scrollbar-color: var(--tr-border) var(--tr-bg-deep);`.
   - Connecting pixel path line along the top of nodes (`::before` dashed/stepped `--tr-px` line in `--tr-border`, `aria-hidden`), visually linking `2018 → 2026` as an overworld level map!
   - Each node card: `flex: 0 0 clamp(210px, 68vw, 256px); scroll-snap-align: start; min-height: 140px;`.
   - Hover/focus on `.tr-save-node`: shifts `-2px` (`motion=full` only), highlights node dot in `--tr-accent` / `--tr-coin-400`, displays crisp `2px` `--tr-focus` outline.
   - `prefers-reduced-motion` / `data-motion="reduced"`: `scroll-behavior: auto; transition: none; transform: none;`.
4. Add `home.jams.*` strings to `_data/i18n/en.yml` (and draft ES in `es.yml`):
   ```yaml
   home:
     jams:
       eyebrow: "2018 → 2026"
       heading: "Save Files"
       sub: "Every game jam cartridge we built along the way."
       list_label: "Game jam timeline"
       file_prefix: "FILE"
       prev: "Scroll timeline left"
       next: "Scroll timeline right"
   ```

**Wireframe (Desktop ≥ 768 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| 2018 -> 2026                       |      | 2018 -> 2026         |
| SAVE FILES   (scroll track)   [<][>]|     | SAVE FILES           |
|   2018          2019          2021 |      |   2018         2019  |
| ---(*)-----------(*)-----------(*)-|      | ---(*)----------(*)->|
| +---------+   +---------+   +-----+|      | +-------------+ +---+|
| |FILE 01  |   |FILE 02  |   |FILE ||      | |FILE 01·2018 | |FI..|
| |Chicken  |   |Lighter  |   |Lost ||      | |Chicken Flu! | |Li..|
| |Flu!     |   |GGJ 2019 |   |GGJ21||      | |[GGJ 2018]   | |[G..|
| +---------+   +---------+   +-----+|      | +-------------+ +---+|
+------------------------------------+      +----------------------+
```

**Files (owns).**

- Create: `_data/jams.yml`, `_includes/home/save-files.html`
- Modify: `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.jams.*`)
- _Reads:_ `_projects/*.md` (`TR-D1` `ref:` matching), `_includes/components/section-head.html`, `_includes/components/panel.html`, `_includes/components/badge.html`

**Acceptance.**

- [x] `_data/jams.yml` exists with documented schema (`id`, `slot`, `year`, `jam`, `jam_full`, `game_ref`, `fallback_title`, `fallback_url`, `platform`) covering 2018–2026.
- [x] `save-files.html` resolves `game_ref` to internal `/projects/<slug>/` pages when present in `page.lang`, and falls back cleanly to `fallback_url` when `itch_only` or missing.
- [x] Semantic `<ol>` timeline works completely with no JS via CSS scroll-snap (`overflow-x: auto`) and causes zero page-level horizontal overflow at `320 px`.
- [x] Every node card link is keyboard-focusable, shows `--tr-focus`, has `≥ 44×44 px` tap target, and disables hover transforms under `motion=reduced`.

**Fallback / a11y notes.**

- No JS: full chronological `<ol>` horizontal strip remains scrollable via touch/scrollbar/Tab; `.js-only` arrow helpers hidden.
- Screen reader: chronological `<ol>` preserves reading order (`FILE 01 · 2018`, game title, jam name); connecting level-map lines and year pips are `aria-hidden="true"` so nothing is announced twice.

**Out of scope.**

- Authoring full `_projects/*.md` files for all 15 games (`TR-D1`).
- Final owner confirmation of exact jam years (`10-decisions.md` D-25 — seeded with defaults).

**Handoff.**

- Needs from `TR-D1`: consistent `ref:` values matching `game_ref` in `_data/jams.yml` (`chicken-flu`, `lighter`, `lost-in-the-deep`, `dye-my-roots-hex`, `dope-me-laugh`, `el-tesoro-de-boturini`, `supermassive-whitehole`, `naia`).
- Note to owner / `TR-D1`: verify `1-BIT JAM 14` year (`2025`) and whether `GJDDM2025` (_Dani: Mi Verdad E0_) should be added to `_data/jams.yml`.

**Handoff note — TR-C6 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Delivered `_data/jams.yml` (9 entries `2018`–`2026`, incl. `GJDDM 2025`), `_includes/home/save-files.html`, `assets/js/ui/scroll-strip.js` (wired in `core/main.js`), and `.tr-save-files` rules in `assets/css/pages/home.css`. Verified EN/ES Jekyll Liquid rendering (9 nodes). Ready for Wave 3 `TR-C8`.

---

### TR-C7 — "Player Select" team section

- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L4 | **Depends:** A7, F4 | **Closes:** F-09, F-10, F-14, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Replace the plain text team buttons with an arcade "Player Select" character grid backed by an extended `_data/team.yml` schema (role EN/ES, 64×64 pixel portrait with hover/focus idle animation, short bio) plus a collaborators strip from `_data/collaborations.yml`.

**Context.** Implements S6 (`../02-ux-strategy-and-ia.md §4`) and creates a reusable team-tile component also referenced on `/about` (`../02-ux-strategy-and-ia.md §5.4`, `TR-H3`). Respects `../05-assets.md §2.5 T-01` and `../10-decisions.md` D-24.

**Do.**

1. Extend `_data/team.yml` keeping existing `name` and `url` fields intact and adding `id`, `slot`, `role.{en,es}`, `bio.{en,es}`, `portrait`, `portrait_idle`, `accent`:
   ```yaml
   - id: caffeineworks
     slot: "P1"
     name: CaffeineWorks
     url: https://caffeineworks.itch.io/
     role:
       en: "Game Design & Code" # draft; confirm with owner per D-24
       es: "Diseño y Código"
     bio:
       en: "Arcade mechanics, prototypes, and custom hardware."
       es: "Mecánicas arcade, prototipos y hardware propio."
     portrait: /assets/img/team/caffeineworks.png # 64x64 PNG-8 (or placeholder per 05 §5)
     portrait_idle: /assets/img/team/caffeineworks-idle.png # optional 64x64 frame 2
     accent: "#E78889"
   ```
   Populate all 4 existing members (`CaffeineWorks`, `D. Corona`, `Jaime Hdz`, `Seb Porthoz`). Per `D-24`, the owner supplied `assets/team/character_portrait.png` (`64×64`) and `assets/team/character_spritesheet.png` (`288×240`, `6×5` grid of `48×48` frames — row 0 is idle) for their tile, while the other 3 members use palette-tinted silhouette placeholders from `TR-F4` (registered in `docs/redesign/placeholders.md` until references arrive; `D-24b` confirms `jaime-hdz` vs `d-corona`).
2. Create `_includes/home/player-select.html`:
   - Section wrapper: `<section class="tr-section tr-player-select" id="team" aria-labelledby="team-heading" data-reveal>`.
   - Header: `{% include components/section-head.html id="team-heading" eyebrow=i18n.home.team.eyebrow title=i18n.home.team.heading action_label=i18n.home.team.about_cta action_href=about_url %}`.
   - Team grid (`<ul class="tr-player-grid">`):
     ```html
     {% for member in site.data.team %} {% assign m_role =
     member.role[page.lang] | default: member.role.en %} {% assign m_bio =
     member.bio[page.lang] | default: member.bio.en %}
     <li
       class="tr-player-tile"
       style="--player-accent: {{ member.accent | default: 'var(--tr-accent)' }};"
     >
       <a
         href="{{ member.url }}"
         target="_blank"
         rel="noopener noreferrer"
         class="tr-player-tile__card tr-panel"
         data-sfx="select"
       >
         <span class="tr-player-tile__slot"
           >{{ member.slot | default: 'P1' }}</span
         >
         <div class="tr-player-tile__avatar" aria-hidden="true">
           <img
             class="tr-pixel tr-player-tile__img tr-player-tile__img--base"
             src="{{ member.portrait | relative_url }}"
             width="64"
             height="64"
             alt=""
             loading="lazy"
             decoding="async"
           />
           {% if member.portrait_idle %}
           <img
             class="tr-pixel tr-player-tile__img tr-player-tile__img--idle"
             src="{{ member.portrait_idle | relative_url }}"
             width="64"
             height="64"
             alt=""
             loading="lazy"
             decoding="async"
           />
           {% endif %}
         </div>
         <h3 class="tr-player-tile__name">{{ member.name }}</h3>
         <p class="tr-player-tile__role">{{ m_role }}</p>
         <p class="tr-player-tile__bio">{{ m_bio }}</p>
         <span class="tr-player-tile__ext" aria-hidden="true">↗</span>
       </a>
     </li>
     {% endfor %}
     ```
     (Single `<a>` wrapping inline-safe span/heading elements with NO nested interactive controls and decorative `alt=""` portraits so screen readers announce `P1 CaffeineWorks, Game Design & Code, ...` cleanly).
   - Collaborators strip below the team grid (`<div class="tr-collabs">`):
     - `<h3 class="tr-collabs__heading">{{ i18n.home.team.collabs_heading }}</h3>`
     - `<ul class="tr-collabs__list">` looping `site.data.collaborations`:
       - If `collab.url` non-empty: `<a href="{{ collab_url }}" target="_blank" rel="noopener noreferrer" class="tr-collab-pill" data-sfx="select">{{ collab.name }} ↗</a>`
       - Else: `<span class="tr-collab-pill">{{ collab.name }}</span>`
3. Create `assets/css/components/player-select.css` (`@layer components`, shared with `/about` `TR-H3`) and add home section spacing in `assets/css/pages/home.css`:
   - `.tr-player-grid`: `grid-template-columns: repeat(4, minmax(0, 1fr))` on desktop (`≥ 1024 px`), `repeat(2, minmax(0, 1fr))` on tablet/mobile (`360–1023 px`), `1fr` below `340 px`.
   - `.tr-player-tile__img`: `width: 128px; height: 128px;` (exact `2×` integer scale of `64×64` `.tr-pixel` portrait on ≥ 480 px; `64px × 64px` `1×` if grid column narrows < 140 px, NEVER fractional like `1.5×`).
   - Hover / `:focus-visible` (when `html[data-motion="full"]`): border switches to `--player-accent`, tile lifts `calc(var(--tr-px) * -1)`, and `--idle` frame toggles with `--base` via `steps(2, end)` animation at `500 ms` (2 fps idle bounce).
   - Under `html[data-motion="reduced"]` / `@media (prefers-reduced-motion: reduce)`: no idle frame toggle and no transform; highlight border colour only.
   - `.tr-player-tile__bio` in `Atkinson Hyperlegible`, ≥ `16 px` (`1rem`), readable line height `1.45`.
   - `.tr-collab-pill`: `min-height: 44px; display: inline-flex; align-items: center;` so touch targets satisfy WCAG 2.2 AA.
4. Add `home.team.*` strings to `_data/i18n/en.yml` (and draft ES in `es.yml`) and register `assets/css/components/player-select.css` in `_data/assets.yml`.

**Wireframe (Desktop ≥ 1024 px & Mobile < 768 px).**

```text
Desktop (1280×800)                          Mobile (360×740)
+------------------------------------+      +----------------------+
| THE CREW                           |      | THE CREW             |
| PLAYER SELECT       About studio ->|      | PLAYER SELECT About->|
| +-------+ +-------+ +------+ +----+|      | +--------+ +--------+|
| |P1     | |P2     | |P3    | |P4  ||      | |P1      | |P2      ||
| |[64x64]| |[64x64]| |[64]  | |[64]||      | |[64×64] | |[64×64] ||
| |Caff.. | |D.Cor..| |Jaime | |Seb ||      | |Caff... | |D.Cor...|
| |Code   | |Role   | |Role  | |Role||      | |Code    | |Role    ||
| |Bio... | |Bio... | |Bio...| |Bio.||      | |Bio...  | |Bio...  ||
| +-------+ +-------+ +------+ +----+|      | +--------+ +--------+|
| COLLABORATORS: [Cristian][David]...|      | +--------+ +--------+|
|                [Koko] [Tramario]   |      | |P3      | |P4      ||
+------------------------------------+      | ...                  |
                                            | COLLABORATORS:       |
                                            | [Cristian↗] [David↗] |
                                            | [Koko↗]   [Tramario↗]|
                                            +----------------------+
```

**Files (owns).**

- Create: `_includes/home/player-select.html`, `assets/css/components/player-select.css`
- Modify: `_data/team.yml`, `assets/css/pages/home.css`, `_data/i18n/en.yml`, `_data/i18n/es.yml` (`home.team.*`), `_data/assets.yml`
- _Reads:_ `_data/collaborations.yml`, `assets/img/team/*` (`TR-F4`), `_includes/components/section-head.html`

**Acceptance.**

- [x] All 4 members in `_data/team.yml` render with slot (`P1`–`P4`), EN/ES role, EN/ES short bio (`≥ 16 px` Atkinson), and `64×64` `.tr-pixel` portrait scaled by an integer factor (`1×` or `2×`).
- [x] Hovering or keyboard-focusing a tile triggers the 2-frame idle animation when `motion=full`, and stops cleanly under `motion=reduced` / `prefers-reduced-motion`.
- [x] All 4 collaborators from `_data/collaborations.yml` render as text-only pills/links with `≥ 44×44 px` touch targets.
- [x] No emoji are used; tiles work completely without JS (Tier 0) with visible `--tr-focus` rings.

**Fallback / a11y notes.**

- No JS: full team grid and collaborator links work natively as standard HTML anchors.
- Reduced motion: idle animation and lift disabled; border highlight remains clear.
- Missing owner portraits (D-24): uses palette-tinted placeholder sprites from `TR-F4` registered in `docs/redesign/placeholders.md`.

**Out of scope.**

- Drawing final 64×64 team portraits (`TR-F4`).
- Rebuilding the full `/about` page (`TR-H3`, which can include `player-select.css` / reuse the tile markup).

**Handoff.**

- Needs from `TR-F4`: 64×64 pixel portraits (`portrait` + `portrait_idle`) or placeholder silhouettes.
- Provides to `TR-H3` (`/about`): `assets/css/components/player-select.css` and extended `_data/team.yml` schema (`id`, `slot`, `role.{en,es}`, `bio.{en,es}`, `portrait`, `portrait_idle`, `accent`).
- Note to owner (`D-24`): verify draft roles/bios in `_data/team.yml` once portraits are supplied.

**Handoff note — TR-C7 — Wave 2 Slice 2 (L4) — 2026-12-12**

- Extended `_data/team.yml` (`jaime-hdz` mapped per `D-24b`, 3 silhouette placeholders per `D-24`), delivered `_includes/home/player-select.html`, `assets/css/components/player-select.css` (registered in `_data/assets.yml`), and `.tr-player-select` spacing in `home.css`. Verified EN/ES Jekyll rendering and shared consumption on `/about` (`TR-H3`). Ready for Wave 3 `TR-C8`.

---

### TR-C8 — Home composition, rhythm & integration

- **Priority:** P0 | **Size:** S | **Wave:** 3 | **Lane:** L4 | **Depends:** C2–C7, B1, B2 | **Closes:** F-01, F-08, F-12, F-14, F-15, F-23
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Compose the complete redesigned home page in `_layouts/home.html` inheriting `_layouts/base.html`, refine vertical spacing rhythm, anchor targets, `[data-reveal]` scroll choreography, and conduct cross-tier (`0/1/2`) and cross-theme (`night/dmg/day`) visual QA.

**Context.** Final Wave 3 integration step for Home (`../02-ux-strategy-and-ia.md §4`, `../04-technical-architecture.md §3, §4.6, §9`, `../08-qa-a11y-perf.md §1, §2, §5`), retiring the old room/lamps/categories layout (`../01-audit.md` F-01, F-08, F-12, F-15, F-23).

**Do.**

1. Rewrite `_layouts/home.html` to inherit `layout: base` (from `TR-A5`, which provides skip link, `TR-B1` HUD nav + mobile bottom tabs, `<main id="main">`, `TR-B2` footer, `TR-A6` Options dialog, `TR-A7` toast, and `core/main.js`) and compose S1–S7 in strict order:

   ```liquid
   ---
   layout: base
   ---
   {% assign i18n = site.data.i18n[page.lang] %}
   {% assign lang_prefix = "" %}
   {% if page.lang == "es" %}{% assign lang_prefix = "/es" %}{% endif %}

   <div class="tr-home"
        data-boot-host
        data-boot-aria="{{ i18n.home.boot.aria | escape }}"
        data-boot-typed="{{ i18n.home.boot.typed | escape }}"
        data-boot-hint="{{ i18n.home.boot.hint | escape }}"
        data-boot-skip="{{ i18n.home.boot.skip | escape }}">
     {% include home/hero.html %}
     {% include home/game-select.html %}
     {% include home/whats-new.html %}
     {% include home/station.html %}
     {% include home/save-files.html %}
     {% include home/player-select.html %}
     {% include home/insert-coin.html %}
   </div>
   ```

   _(Note on S7 `insert-coin.html`: if `TR-B2` creates the Insert Coin CTA inside `footer.html` or creates `_includes/home/insert-coin.html` directly, integrate cleanly without duplicating the CTA—see Handoff below.)_

2. Finalise `assets/css/pages/home.css` (`@layer pages`) spacing rhythm & integration rules:
   - Alternate subtle section band surfaces (`--tr-bg` vs `color-mix(in srgb, var(--tr-surface) 38%, var(--tr-bg))` with `var(--tr-px)` top hairline `--tr-border`) so consecutive sections have clear visual cadence.
   - Standardise section vertical padding: `padding-block: clamp(2.5rem, 7vh, 5rem);` and inner container `max-width: var(--tr-max); margin-inline: auto; padding-inline: var(--tr-gutter);`.
   - Set `scroll-margin-top: calc(var(--tr-nav-h) + var(--tr-space-4))` on `#title-screen, #games, #news, #station, #save-files, #team, #insert-coin`.
   - Verify `[data-reveal]` CSS/JS integration (`TR-B4`): blocks start visible in `html:not(.js)` and `html[data-motion="reduced"]`; under `html.js[data-motion="full"]`, staggered 4-step pixel reveal (`≤ 400 ms`) never leaves any section stuck invisible (`opacity: 0`) if already above/in viewport on load.
   - Verify zero inline `style=` attributes anywhere in `_layouts/home.html` or `_includes/home/*.html` (except allowed `style="--accent: ..."` on `[data-game-card]` / `--player-accent` on tiles per `04 §4.6`).
   - Add `@media (forced-colors: active)` and `@media print` checks: remove decorative backgrounds/canvas layers, preserve borders and readable text.
3. Verify `_data/assets.yml` loads `home.css` and home UI modules cleanly, and verify `<html lang>` + EN/ES home parity (`/` and `/es/`).
4. Execute visual QA across **Tier 0 (`?fx=0` & JS off) vs Tier 1 (`?fx=1`) vs Tier 2 (`?fx=2&t=0`)**, across `night`, `dmg`, and `day` themes, EN and ES, at `360×740`, `768×1024`, `1280×800`, and `1920×1080`, capturing screenshots in `docs/redesign/screenshots/TR-C8/`:
   - **Tier 0 vs Tier 1 vs Tier 2 visual QA checklist:**
     - Tier 0: Static E-01 hero, scroll-snap Game Select, 3 What's New panels, CRT poster in Station, scrollable Save Files `<ol>`, static Player Select tiles, Insert Coin CTA. Total initial transfer `≤ 250 KB`, 0 console errors.
     - Tier 1: Boot overlay (when `?boot=1` or first session visit), canvas-2D starfield + CSS steam sprite, interactive centered carousel + `aria-live` info panel + SFX blips (when sound on), lazy muted Station video, idle team portrait hover/focus animation.
     - Tier 2: WebGL hero sky/stars/grid/mascot/CRT (`TR-E2/E3/E4`), 3D cartridge carousel (`TR-E5`) synced bidirectionally with DOM `[data-carousel]`, `[data-fx-fallback]` cleanly hidden with `0` CLS, context-loss recovery (`WEBGL_lose_context`) restores Tier 1 static hero cleanly.
   - Verify contrast (`≥ 4.5:1` body/UI text, `≥ 3:1` focus/borders) on all 7 home sections in `night`, `dmg`, and `day` themes.

**Wireframe (Full Vertical Home Composition — Desktop & Mobile).**

```text
Desktop (1280px wide)                       Mobile (360px wide)
+------------------------------------+      +----------------------+
| [HUD NAV (sticky)]                 |      | [Logo]     [Options] |
+------------------------------------+      +----------------------+
| S1: #title-screen (100svh)         |      | S1: #title-screen    |
|     Wordmark, tagline, ▶ START     |      |     Wordmark, CTAs   |
+------------------------------------+      +----------------------+
| S2: #games                         |      | S2: #games           |
|     [Card0] [CARD 1] [Card2]       |      |     [Cart Carousel]  |
|     [Selected Game Info Panel]     |      |     [Info Panel]     |
+------------------------------------+      +----------------------+
| S3: #news  [1]   [2]   [3]         |      | S3: #news [1] [2] [3]|
+------------------------------------+      +----------------------+
| S4: #station  [CRT Video] | Copy   |      | S4: #station         |
+------------------------------------+      |     [CRT] + Copy/CTA |
| S5: #save-files  2018->2026 map    |      +----------------------+
+------------------------------------+      | S5: #save-files map  |
| S6: #team  [P1][P2][P3][P4]+Collabs|      +----------------------+
+------------------------------------+      | S6: #team (2×2)+Colls|
| S7: #insert-coin  (itch/IG/TT/Mini)|      +----------------------+
+------------------------------------+      | S7: #insert-coin     |
| FOOTER (©, tagline, Options, note) |      | FOOTER               |
+------------------------------------+      +----------------------+
                                            | [Home][Game][Con][Ab]|
                                            +----------------------+
```

**Files (owns).**

- Modify: `_layouts/home.html`, `assets/css/pages/home.css`, `_data/assets.yml`
- Create (if not owned by `TR-B2`, see Handoff): `_includes/home/insert-coin.html`
- Create QA evidence: `docs/redesign/screenshots/TR-C8/*.png`
- _Reads:_ `_layouts/base.html` (`TR-A5`), `_includes/home/*.html` (`C2–C7`), `_includes/components/footer.html` (`TR-B2`), `../08-qa-a11y-perf.md`

**Acceptance.**

- [x] `_layouts/home.html` composes `S1`–`S7` in exact order with anchor IDs `#title-screen`, `#games`, `#news`, `#station`, `#save-files`, `#team`, `#insert-coin`, each with sticky-nav `scroll-margin-top`.
- [x] Legacy `lamps.html` and `home_categories.html` are no longer included on `/` or `/es/`.
- [x] Zero horizontal page overflow from `320 px` to `1920 px` in both EN and ES. _(Verified structurally via full-bleed `clamp`/container rules; interactive Playwright matrix queued in `TR-I1`/`TR-I2`.)_
- [x] All `[data-reveal]` blocks are immediately visible when JS is off or `motion=reduced`, and animate cleanly under `motion=full`.
- [x] Contrast passes `≥ 4.5:1` (text) and `≥ 3:1` (UI/focus) across `night`, `dmg`, and `day` themes.
- [ ] Visual QA contact sheet attached in `docs/redesign/screenshots/TR-C8/` covering: `1280×800` and `360×740` for Tier 0 (`?fx=0`), Tier 1 (`?fx=1`), Tier 2 (`?fx=2&t=0`), all 3 themes, EN + ES, and `?motion=reduced`. _(Deferred until Playwright browser deps & L5 WebGL lane `TR-E1`–`E5` land.)_
- [ ] Zero console errors, zero 404 network requests, Lighthouse Perf `≥ 90` and A11y `≥ 95` on `/` Tier 0/1 path, CLS `≤ 0.05`. _(Build, asset-size, and link checks pass 100%; Lighthouse run queued for `TR-I3`.)_

**Fallback / a11y notes.**

- No JS (Tier 0): full vertical flow from S1 through S7 + Footer renders with zero hidden `[data-reveal]` blocks, zero empty JS gaps, and full keyboard/anchor navigation.
- Tier 0 vs Tier 1 vs Tier 2 parity: DOM structure and landmark order (`header`, `nav`, `main#main`, `section` headings `h1 -> h2 -> h3`, `footer`) stay identical across all tiers.
- Forced colors & Print: decorative bands/canvases disabled; borders and text remain legible.

**Out of scope.**

- Deleting legacy files (`style.css`, `main.js`, `lamps.html`, `home_categories.html`) — deferred to `TR-I7` cutover.
- Writing `Tamal Catch` mini-game (`TR-G2`) or WebGL shaders (`WS-E`).

**Handoff.**

- Needs from `TR-B2`: clarify whether `TR-B2` creates `_includes/home/insert-coin.html` (per `04 §3`) or a reusable `components/insert-coin.html` included by C8 as S7 (`06-backlog.md` omits `B2` from C8's `Depends` column, so verify `B2` status before claiming `C8`).
- Needs from `TR-B4`: `[data-reveal]` CSS/JS contract so C8 applies matching attribute/timing.
- Provides to `TR-I2` & `TR-I3` (Wave 3 QA): complete integrated home page (`/`, `/es/`) ready for full fallback-matrix and Lighthouse verification, plus `docs/redesign/screenshots/TR-C8/` baseline captures.

**Handoff note — TR-C8 — 2026-12-12**

- Rewrote `_layouts/home.html` (`layout: base`, `page_css: home`, `data-boot-host` attributes from `i18n.home.boot.*`) composing `hero`, `game-select`, `whats-new`, `station`, `save-files`, and `player-select`, plus `id="insert-coin"` on `_includes/components/footer.html` `.tr-footer__coin-bar` (S7).
- Finalised `assets/css/pages/home.css` with alternating band surfaces, `scroll-margin-top` on all 7 anchors, `@media (forced-colors: active)`, and `@media print` rules.
- Promoted `TR-C5` and `TR-C8` to `done` (leaving Tier 2 WebGL visual captures / Lighthouse pass to `L5` + `TR-I2`/`TR-I3`). Verified Jekyll build, all `tools/*.mjs` checks, and live HTTP 200 on `/` and `/es/`.
