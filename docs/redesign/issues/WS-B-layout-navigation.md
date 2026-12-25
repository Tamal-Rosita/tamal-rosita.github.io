# WS-B — Layout & Navigation

> Lane(s): L1 (`TR-B2`, `TR-B4`, `TR-B6`), L4 (`TR-B1`), L7 (`TR-B3`, `TR-B5`) · Owns: `_includes/components/{hud-nav,bottom-tabs,button-hints,footer}.html`, `_includes/seo.html`, `_data/nav.yml`, `404.html`, `robots.txt`, `manifest.webmanifest` (shared with `TR-F7`), `assets/css/components/{hud-nav,bottom-tabs,button-hints,footer,transitions}.css`, `assets/css/pages/404.css`, `assets/js/ui/{nav,gamepad-nav,reveals,gameover-404}.js` · Reads: `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../07-agent-playbook.md`
> Workstream goal: Replace the legacy top hamburger bar, room lamps, and footer with the sticky "Tamal Station" HUD navigation, mobile bottom tab bar, ref-based bilingual switcher, desktop button-hint bar with Gamepad API navigation, reduced-motion-safe View Transitions and scroll reveals, a themed 404 GAME OVER screen, and full SEO/sitemap/manifest metadata.
> Shared rules for this workstream: Every nav, footer, and 404 surface must work at Tier 0 (`?fx=0`, no JS) using semantic HTML and CSS; all user-facing copy lives in `_data/i18n/{en,es}.yml` under `nav.*` (append-only; note `error404.*` alignment with `TR-H1`/`TR-H2`); never hard-code colours outside `assets/css/tokens.css` or inline CSS styles in templates.

## Issues

### TR-B1 — HUD nav + mobile bottom tabs + ref-based language switch

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L4 | **Depends:** A5, A7, H2 | **Closes:** F-05
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the sticky "Tamal Station" top HUD bar (auto-compacting on scroll), the thumb-reach mobile bottom tab bar, and the `ref`-based bilingual language switcher with a post-navigation fallback toast for untranslated pages.

**Context.** Legacy `_includes/nav.html` breaks whenever EN/ES slugs differ or translations are missing (`../01-audit.md` F-05) and ships a 790 KB PNG logo (`F-16`). Design and accessibility contracts live in `../02-ux-strategy-and-ia.md §4, §6`, `../03-art-direction.md §5`, and `../04-technical-architecture.md §4.1–4.6, §10`. Coordinates with `TR-H2` (`_includes/helpers/lang-pair.html`) and `TR-A5` (`_layouts/base.html` `<header class="tr-hud" data-hud>`).

**Do.**

1. Create `_data/nav.yml` listing the 4 canonical studio routes:
   - `home` (`ref: home`, `url_en: /`, `url_es: /es/`, `icon: home`, `i18n_key: home`, `hud: false`, `tab: true`)
   - `games` (`ref: projects`, `url_en: /projects/`, `url_es: /es/projects/`, `icon: games`, `i18n_key: games`, `hud: true`, `tab: true`)
   - `console` (`ref: console`, `url_en: /console/`, `url_es: /es/console/`, `icon: console`, `i18n_key: console`, `hud: true`, `tab: true`)
   - `about` (`ref: about`, `url_en: /about`, `url_es: /es/about`, `icon: about`, `i18n_key: about`, `hud: true`, `tab: true`)
2. Create `_includes/components/hud-nav.html` (rendered inside `_layouts/base.html`'s `<header class="tr-hud" data-hud>` right after `<a class="tr-skip-link" href="#main">`):
   - Semantic `<nav class="tr-hud-nav" aria-label="{{ i18n.nav.aria_main }}" data-hud-nav>`:
   - **Left brand slot**: `<a class="tr-hud-nav__brand" href="{{ home_url | relative_url }}" {% if page.ref == 'home' %}aria-current="page"{% endif %}>` displaying the small optimised mascot/wordmark export from `TR-F2` (`assets/img/brand/logo-wordmark-horiz-light-1x.webp` / `mascot-tamal-256.webp` with explicit `width`/`height`, never legacy `tamal-rosita-logo.png`).
   - **Center links (hidden `< 768 px`, shown `>= 768 px`)**: `<ul class="tr-hud-nav__list">` iterating `_data/nav.yml` entries with `hud: true`. Compute `aria-current="page"` on exact `page.url == item_url` match and `.is-active` when `page.url` sits under `/projects/` or `/es/projects/`.
   - **Right utility cluster**:
     - **Language switch** using the `ref`-based Liquid lookup (`{% include helpers/lang-pair.html %}` from `TR-H2`):
       1. Determine `current_lang = page.lang | default: 'en'` and opposite `target_lang` (`'es'` or `'en'`).
       2. Search `site.pages` and `site.projects` for a document matching `item.ref == page.ref` and `item.lang == target_lang` (when `page.ref` is present).
       3. If found, link directly to `alt_item.url`; if missing, fall back to the other-language home (`'/?untranslated=1'` or `'/es/?untranslated=1'`) and set `data-lang-fallback="true"`.
       4. Render `<a class="tr-hud-nav__lang tr-btn tr-btn--ghost" href="{{ lang_pair_url | relative_url }}" hreflang="{{ target_lang }}" lang="{{ target_lang }}" aria-label="{{ i18n.nav.lang_switch_label }}" {% unless lang_pair_found %}data-lang-fallback="true"{% endunless %}>{{ i18n.nav.lang_label }}</a>`.
     - **Sound toggle** (`.js-only`): `<button type="button" class="tr-hud-nav__btn js-only" data-sound-toggle aria-pressed="false" aria-label="{{ i18n.nav.sound_off }}">` with U-03 `sound-on` / `sound-off` `.tr-icon` mask (`TR-A7`).
     - **Options trigger** (`.js-only`): `<button type="button" class="tr-hud-nav__btn js-only" data-settings-open aria-haspopup="dialog" aria-label="{{ i18n.nav.options }}">` with U-03 `gear` icon + text label at `>= 1024 px`.
3. Create `_includes/components/bottom-tabs.html`:
   - `<nav class="tr-bottom-tabs" aria-label="{{ i18n.nav.aria_mobile }}" data-bottom-tabs>` iterating `_data/nav.yml` items with `tab: true` (`Home`, `Games`, `Console`, `About`), each as an `<a>` with U-03 16×16 `.tr-icon`, concise label, and `aria-current="page"` when active.
4. Create `assets/css/components/hud-nav.css` and `assets/css/components/bottom-tabs.css` (`@layer components`, append to `_data/assets.yml`):
   - HUD nav (`03 §5`): sticky (`position: sticky; top: 0; z-index: var(--tr-z-nav)`), `--tr-surface` (`--tr-panel-700`) background, `2px` `--tr-border` (`--tr-line-600`) bottom border, `min-height: max(var(--tr-nav-h), 44px)` so touch targets remain `>= 44 px` even when `--tr-px` shrinks to `2px`/`3px` below `1280 px`. Active tab displays a stepped `calc(var(--tr-px) * 1)` `--tr-accent` underline.
   - Compact state (`[data-compact="true"]`): compacts bar height to `max(calc(var(--tr-px) * 8), 32px)` on desktop `@media (pointer: fine)` while preserving `>= 44 px` hit areas on coarse pointers; transitions disabled under `html[data-motion="reduced"]`.
   - Bottom tabs: hidden at `@media (min-width: 768px)` and `@media print`; fixed bottom (`inset-inline: 0; bottom: 0; z-index: var(--tr-z-nav); padding-bottom: env(safe-area-inset-bottom)`); tap targets `>= 48×48` CSS px; add bottom clearance on `body` `< 768 px` (`padding-bottom: calc(60px + env(safe-area-inset-bottom))`).
   - Skip link / anchor clearance: ensure `main#main, [id]` retain `scroll-margin-top: calc(var(--tr-nav-h) + var(--tr-space-4))` (`TR-A2`) so `#main` skip target never hides behind the sticky HUD.
5. Create `assets/js/ui/nav.js` (`export function initNav()`):
   - Passive `scroll` + `rAF` listener toggles `hudEl.dataset.compact = window.scrollY > 64 ? 'true' : 'false'`.
   - Syncs `[data-sound-toggle]` `aria-pressed`, `aria-label`, and icon state with `settings.get().sound` and `settings.subscribe(...)`; clicking calls `settings.set({ sound: !cur })` and `sfx.play('select')` when turning on.
   - Handles untranslated fallback arrival: checks `URLSearchParams(location.search).get('untranslated') === '1'` (or `sessionStorage['tr.toast.pending']` if set on click), removes the param via `history.replaceState` without reload, and fires `showToast(untranslatedMsg)` via `ui/toast.js`.
   - Dispatches `document.dispatchEvent(new CustomEvent('tr:navigate', { detail: { href } }))` on internal nav link clicks (without calling `preventDefault()`).
6. Append missing `nav.*` keys (`home`, `games`, `console`, `about`, `options`, `sound_on`, `sound_off`, `lang_label`, `lang_switch_label`, `lang_fallback_toast`, `aria_main`, `aria_mobile`) to `_data/i18n/{en,es}.yml`.

**Files (owns).** `_data/nav.yml`, `_includes/components/hud-nav.html`, `_includes/components/bottom-tabs.html`, `assets/css/components/hud-nav.css`, `assets/css/components/bottom-tabs.css`, `assets/js/ui/nav.js` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`nav.*`, append). _Reads:_ `_includes/helpers/lang-pair.html` (`TR-H2`), `_layouts/base.html` (`TR-A5`), `assets/js/core/{settings,sfx}.js`, `assets/js/ui/toast.js`.

**Acceptance.**

- [x] HUD nav sticks to viewport top across all `layout: base` pages, compacts at `scrollY > 64`, and never overlaps `#main` when activating `.tr-skip-link`.
- [x] On mobile (`360×740`), top HUD shows brand + utility controls cleanly and bottom tab bar renders 4 tabs with `>= 48×48` CSS px tap targets and zero horizontal scroll (`320 px` checked).
- [x] Language switch resolves `ref`-paired URLs across both `site.pages` and `site.projects` (e.g. `/projects/naia/` <-> `/es/projects/naia/`), and missing translations fall back to target-language home plus the `role="status"` fallback toast at Tier 1+.
- [x] Active route has `aria-current="page"` in both top HUD and bottom tabs; works with JS disabled (`?fx=0`, `.js-only` buttons hidden).
- [x] Passes keyboard focus order, `forced-colors: active`, and `night`/`dmg`/`day` contrast (`>= 4.5:1`).

**Fallback / a11y notes.** Without JS (`Tier 0`), `.js-only` Sound and Options triggers hide cleanly while every nav link and the `ref`-resolved language link operate natively. Under `data-motion="reduced"`, compacting snaps immediately.

**Out of scope.** Authoring `ref:` keys on `_projects/*.md` (`TR-D1`), implementing `<dialog data-settings-dialog>` (`TR-A6`), or deleting legacy `_includes/nav.html` (`TR-I7`).

**Handoff.** Confirm `_layouts/base.html` (L2/`TR-A5`) includes `components/hud-nav.html` inside `<header data-hud>`, `components/bottom-tabs.html` after `<main>`, and calls `initNav()` from `core/main.js`. Attach `360×740` and `1280×800` screenshots in `docs/redesign/screenshots/TR-B1/`.

**Handoff note — TR-B1 — Wave 2 M4 + M9 Integration — 2026-12-11**

- Delivered `_data/nav.yml`, `_includes/components/{hud-nav,bottom-tabs}.html`, `assets/css/components/{hud-nav,bottom-tabs}.css` (registered in `_data/assets.yml`), and `assets/js/ui/nav.js` (`initNav()` wired in `core/main.js`, included in `_layouts/base.html`).
- Verified in rendered HTML (`/projects/naia/`, `/console/`, `/news/`, `/404.html`) and `node tools/check-links.mjs --dir /tmp/tr-verify-site`. Desktop/mobile screenshots (`360×740`, `1280×800`) and `/` + `/about` cutover follow in `TR-C8`, `TR-H3`, and Wave 3 `TR-I5`.

---

### TR-B2 — Footer "Insert coin" + social links

- **Priority:** P0 | **Size:** S | **Wave:** 2 | **Lane:** L1 | **Depends:** A7 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create the shared footer component with an "Insert coin" CTA strip, pixel-icon social links driven by `_data/socials.yml`, a no-JS build-time copyright year, utility links, privacy note, and a hook for launching Tamal Catch.

**Context.** Legacy `_includes/footer.html` depends on JS `#currentYear` and legacy `_includes/social_links.html` uses inconsistent inline SVGs (`../02-ux-strategy-and-ia.md §4, §7`; `../04-technical-architecture.md §3`).

**Do.**

1. Create `_includes/components/footer.html` (rendered inside `_layouts/base.html` `<footer class="tr-footer">` landmark):
   - **"Insert Coin" CTA row (`.tr-footer__coin-bar`)**:
     - Heading/eyebrow (`i18n.nav.footer.insert_coin`).
     - Social links iterating `site.data.socials` (`tiktok`, `instagram`, `itchio`) with `TR-A7`/`TR-F4` U-03 pixel mask `.tr-icon` sprites (no legacy inline SVGs) and `data-outbound` hook ready for `TR-G6` component replacement.
     - Footer language toggle mirror link (`ref`-resolved via `helpers/lang-pair.html` if available, else `/` or `/es/`).
     - Mini-game launch trigger `<button type="button" class="tr-btn tr-btn--primary js-only" data-game-launch="tamal-catch" data-sfx="coin">{{ i18n.nav.footer.play_minigame }}</button>`.
   - **Meta & utility row (`.tr-footer__meta`)**:
     - Tagline (`i18n.nav.footer.tagline`).
     - Build-time copyright `&copy; {{ 'now' | date: '%Y' }} {{ site.title }}.` (works with zero JS).
     - Quick links list: Home, Games (`/projects/`), Console (`/console/`), About (`/about`), News (`/news/`), Atom feed (`/feed.xml`), and `.js-only` Options link (`[data-settings-open]`).
     - Privacy note (`i18n.nav.footer.privacy_note`): concise explanation that preferences/trophies/high scores stay in local browser storage and can be cleared in Options.
2. Create `assets/css/components/footer.css` (`@layer components`, register in `_data/assets.yml`):
   - Uses `--tr-surface`, `--tr-border` (`2px` top rule), `--tr-text-2`, `--tr-text-3`, `--tr-accent`, `--tr-max`, and `--tr-space-*`.
   - Enforces `>= 44×44` px tap targets on social buttons and links, clean wrapping on `320 px` screens, and hides `.js-only` mini-game/Options triggers at Tier 0.
3. Append `nav.footer.*` strings to `_data/i18n/{en,es}.yml`.

**Files (owns).** `_includes/components/footer.html`, `assets/css/components/footer.css` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`nav.footer.*`, append). _Reads:_ `_data/socials.yml`, `_includes/helpers/lang-pair.html`, `_layouts/base.html`.

**Acceptance.**

- [x] Footer displays valid build-time year, tagline, social links, utility routes, and `/feed.xml` link at Tier 0 (JS disabled).
- [x] All external social links open safely (`target="_blank" rel="noopener noreferrer"`), have descriptive accessible labels, and meet `>= 44×44` px touch size.
- [x] At `360×740`, mobile bottom tab bar (`TR-B1`) never obscures footer links or privacy text.
- [x] Passes WCAG AA contrast (`>= 4.5:1`) and visible focus rings in `night`, `dmg`, `day`, and `forced-colors`.

**Fallback / a11y notes.** Pure semantic `<footer>` landmark with `<a>` links at Tier 0; `.js-only` hides the mini-game and Options triggers when JS is off.

**Out of scope.** Outbound analytics events (`TR-G6`, `TR-I6`), Tamal Catch gameplay (`TR-G2`), or removing legacy `_includes/footer.html` / `_includes/social_links.html` (`TR-I7`).

**Handoff.** `TR-A5` includes `components/footer.html` in `_layouts/base.html`; `TR-G6` upgrades the footer social strip via `components/outbound-cta.html`; `TR-G2` binds `[data-game-launch="tamal-catch"]`.

**Handoff note — TR-B2 — Wave 2 M1 + M9 Integration — 2026-12-11**

- Delivered `_includes/components/footer.html` (wired in `_layouts/base.html`), `assets/css/components/footer.css` (registered in `_data/assets.yml`), and `nav.footer.*` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Verified across all `layout: base` rendered pages (`/projects/naia/`, `/console/`, `/news/`, `/404.html`), `check-i18n.mjs`, `contrast.mjs`, and `check-links.mjs`.

---

### TR-B3 — Button-hint bar + gamepad/keyboard navigation

- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L7 | **Depends:** B1, C3 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build an EmulationStation-style desktop button-hint bar and `ui/gamepad-nav.js` Gamepad API navigation module with deadzone filtering, initial/repeat delays, dialog focus scoping, and WebAudio SFX integration.

**Context.** Unifies desktop/controller ergonomics with the studio's EmulationStation console (`../02-ux-strategy-and-ia.md §6`; `../05-assets.md §2.3 U-05`; `../04-technical-architecture.md §4.3–4.4`). Consumes `getCarousel(rootEl)` / `tr:select` defined by `TR-C3`.

**Do.**

1. Create `_includes/components/button-hints.html`:
   - `<aside class="tr-button-hints js-only" data-button-hints data-visible="false" aria-hidden="true">` rendering 4 glyph+label pairs (`dpad`, `a`, `b`, `start` from `TR-F4` `assets/img/ui/glyphs/*.svg` / `.png` with crisp symbol fallback):
     - `◀ ▶` + `i18n.nav.hints.browse`
     - `Ⓐ` + `i18n.nav.hints.select`
     - `Ⓑ` + `i18n.nav.hints.back`
     - `START` + `i18n.nav.hints.options`
2. Create `assets/css/components/button-hints.css` (`@layer components`, register in `_data/assets.yml`):
   - Strictly desktop fine-pointer only: `display: none;` by default; shown **only** inside `@media (pointer: fine) and (hover: hover) and (min-width: 768px)` when `[data-visible="true"]`; always `display: none` under `@media print` and `html:not(.js)`.
   - Fixed bottom bar (`z-index: calc(var(--tr-z-nav) - 1)`), `--tr-surface` fill, `2px` `--tr-border` top rule, `Press Start 2P` `8px` labels (`--tr-font-label`), `--tr-coin-400` / `--tr-accent` glyph highlights.
   - Stepped `120ms` reveal transition under `html[data-motion="full"]`, instant toggle under `html[data-motion="reduced"]`.
3. Create `assets/js/ui/gamepad-nav.js` (`export function initGamepadNav()`):
   - **Hint visibility**: reveals `[data-button-hints]` (`data-visible="true"`) whenever `focusin` enters `[data-carousel-region]` / `[data-carousel]` OR when any gamepad is connected (`gamepadconnected` or non-null `navigator.getGamepads?.()`); hides on carousel `focusout` if zero gamepads are connected.
   - **Polling lifecycle**: starts `requestAnimationFrame` loop ONLY upon `gamepadconnected` (or existing connected pad on load); cancels loop when `gamepaddisconnected` leaves 0 pads, and pauses polling when `document.hidden === true` (`visibilitychange`).
   - **Standard Gamepad Mapping** (`DEADZONE = 0.35`, `REPEAT_DELAY = 360`, `REPEAT_INTERVAL = 110` ms):
     - D-pad Left/Right (`buttons[14]`/`[15]`) and Left Stick X (`Math.abs(axes[0]) >= 0.35`): if focus is inside `[data-carousel-region]` / `[data-carousel]`, call `getCarousel(el)?.prev('pad')` / `.next('pad')` (emitting `tr:select` `{ slug, index, source: 'pad' }`, with `ArrowLeft`/`ArrowRight` fallback); otherwise step focus backward/forward among visible focusable controls (`a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])`), scoped to `<dialog[open]>` if one is open. Calls `sfx.play('move')`.
     - D-pad Up/Down (`buttons[12]`/`[13]`) and Left Stick Y (`Math.abs(axes[1]) >= 0.35`): step focus to previous/next interactive element (or scroll smoothly when stepping off-edge) + `sfx.play('move')`.
     - `A` (`buttons[0]`, edge-triggered): activate `document.activeElement` (click/follow link, or activate selected carousel item) + `sfx.play('select')`.
     - `B` (`buttons[1]`, edge-triggered): close topmost `<dialog[open]>`, blur carousel, or navigate `history.back()` if available + `sfx.play('back')`.
     - `Start` (`buttons[9]`, edge-triggered): toggle `[data-settings-dialog]` (`[data-settings-open]?.click()` or `dialog.close()`) + `sfx.play('select')`.
   - Shows a non-blocking status toast (`i18n.nav.hints.pad_connected`) on first `gamepadconnected`.
4. Append `nav.hints.*` keys to `_data/i18n/{en,es}.yml` and initialize `initGamepadNav()` in `core/main.js` (`TR-A5`).

**Files (owns).** `_includes/components/button-hints.html`, `assets/css/components/button-hints.css`, `assets/js/ui/gamepad-nav.js` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`nav.hints.*`, append). _Reads:_ `assets/js/ui/carousel.js` (`TR-C3`), `assets/js/core/sfx.js` (`TR-F8`), `assets/js/ui/toast.js` (`TR-A7`), `_layouts/base.html`.

**Acceptance.**

- [x] Button-hint bar never displays on touch devices (`pointer: coarse`), mobile viewports (`< 768 px`), print preview, or with JS disabled (`?fx=0`).
- [x] Focusing `[data-carousel]` on desktop shows the hint bar and blurring hides it (unless a gamepad is connected).
- [x] Mocked `navigator.getGamepads()` tests verify: stick magnitude `< 0.35` produces zero movement; holding D-pad fires once, waits `360 ms`, then repeats every `110 ms`; `A`/`B`/`Start` trigger strictly once per press and invoke `sfx.play('select'|'back')`.
- [x] When Options or Lightbox `<dialog>` is open, gamepad navigation stays confined inside the modal and `B` closes it cleanly.

**Fallback / a11y notes.** Browsers lacking `navigator.getGamepads` exit safely without throwing; hint bar carries `aria-hidden="true"` so screen readers aren't cluttered with duplicate shortcut badges.

**Out of scope.** Modifying `carousel.js` internals (`TR-C3`), WebAudio synthesis (`TR-F8`), or Tamal Catch game controls (`TR-G2`).

**Handoff.** `TR-A5` includes `components/button-hints.html` in `_layouts/base.html` and imports `initGamepadNav()` in `core/main.js`.

**Handoff note — TR-B3 — Wave 2 Slice 2 (L7) — 2026-12-12**

- Delivered `_includes/components/button-hints.html`, `assets/css/components/button-hints.css` (registered in `_data/assets.yml`), `assets/js/ui/gamepad-nav.js` (wired in `main.js` & `base.html`), `nav.hints.*` EN/ES keys, and `tools/test-gamepad.mjs` (9/9 passing).

---

### TR-B4 — Page transitions & scroll reveals (View Transitions + CSS)

- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L1 | **Depends:** A5 | **Closes:** F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Add progressive cross-document View Transitions (`@view-transition`) and `[data-reveal]` scroll-triggered stepped pixel mask reveals that never hide content without JS and respect `prefers-reduced-motion` / `data-motion="reduced"`.

**Context.** Closes `F-14` for navigation and section reveal choreography (`../03-art-direction.md §6`; `../04-technical-architecture.md §4.5, §8.4`).

**Do.**

1. Create `assets/css/components/transitions.css` (inside `@layer fx` / `@layer utilities`, register in `_data/assets.yml`):
   - **Smooth scroll gating**: `html[data-motion="full"] { scroll-behavior: smooth; }`, `html[data-motion="reduced"] { scroll-behavior: auto; }`.
   - **Cross-document View Transitions**:
     ```css
     @media (prefers-reduced-motion: no-preference) {
       @view-transition {
         navigation: auto;
       }
       ::view-transition-old(root) {
         animation: tr-vt-out 160ms var(--tr-ease-step) both;
       }
       ::view-transition-new(root) {
         animation: tr-vt-in 220ms var(--tr-ease-step) both;
       }
       html[data-motion="full"] .tr-hud {
         view-transition-name: tr-hud-nav;
       }
     }
     html[data-motion="reduced"]::view-transition-old(root),
     html[data-motion="reduced"]::view-transition-new(root) {
       animation-duration: 80ms;
       animation-timing-function: linear;
     }
     ```
   - **`[data-reveal]` stepped mask rules**:
     - Default / Tier 0 (`html:not(.js)`), `html[data-motion="reduced"]`, `@media (prefers-reduced-motion: reduce)`, and `@media print`: `[data-reveal]` is always `opacity: 1; mask-image: none; transform: none;`.
     - Only `[data-reveal="pending"]` (applied by JS solely to below-the-fold elements when `data-motion="full"` and `IntersectionObserver` exist) hides pre-reveal via opacity/stepped mask.
     - `[data-reveal="visible"]` runs a 4-step pixel dissolve (`steps(4, end)`, `320ms` duration, staggered `calc(var(--tr-reveal-i, 0) * 40ms)` capped at `160ms`, total `<= 400ms` per `03 §6`).
2. Create `assets/js/ui/reveals.js` (`export function initReveals()`):
   - Return immediately (leaving everything visible) if `!('IntersectionObserver' in window)` or `document.documentElement.dataset.motion === 'reduced'` or `matchMedia('(prefers-reduced-motion: reduce)').matches`.
   - Inspect all `[data-reveal]`: elements already visible above/within the initial viewport (`rect.top < window.innerHeight * 0.92`) stay `data-reveal="visible"`; below-fold elements get `data-reveal="pending"` with stagger index `--tr-reveal-i` (`0..4`).
   - Observe pending elements (`threshold: 0.12`, `rootMargin: '0px 0px -24px 0px'`); on intersection, set `el.dataset.reveal = 'visible'` and unobserve.
   - Subscribe to `tr:settings`: switching `motion` to `'reduced'` immediately sets all `[data-reveal]` to `'visible'` and disconnects the observer.
   - On `pageshow` (bfcache return) or `1500ms` safety check after scroll stop, guarantee no in-viewport element remains `pending`.

**Files (owns).** `assets/css/components/transitions.css`, `assets/js/ui/reveals.js` (create); `_data/assets.yml` (append). _Reads:_ `assets/js/core/settings.js`, `../03-art-direction.md §6`.

**Acceptance.**

- [x] With JS off (`?fx=0`) or `IntersectionObserver` absent, 100 % of `[data-reveal]` sections render visible (`opacity: 1`, `FB-1`).
- [x] With `?motion=reduced` or OS `prefers-reduced-motion: reduce`, `[data-reveal]` blocks show immediately with zero mask dissolve, `scroll-behavior` is `auto`, and View Transitions cap at `<= 100 ms` (`FB-3`).
- [x] On Chromium at `?fx=1`, internal navigation triggers `@view-transition` cleanly and scrolling reveals sections in `40 ms` stepped increments (`total <= 400 ms`).
- [x] Navigating Back (`bfcache`, `FB-11`) never leaves sections invisible.

**Fallback / a11y notes.** Opt-in `pending` state ensures JS errors or slow scripts never trap content invisible; zero flashes `> 3 Hz`; `forced-colors` skips custom masks cleanly.

**Out of scope.** WebGL static transition overlay (`TR-E8`, which should defer to CSS View Transitions when supported).

**Handoff.** `TR-A5` invokes `initReveals()` in `core/main.js`; `TR-E8` checks `CSS.supports('selector(::view-transition)')` before mounting its fallback canvas.

**Handoff note — TR-B4 — Wave 2 Slice 2 (L1) — 2026-12-12**

- Delivered `assets/css/components/transitions.css` (registered in `_data/assets.yml` `[slot: fx]`) and `assets/js/ui/reveals.js` (`initReveals()` wired in `core/main.js`), verified via 6/6 unit tests and live Chromium build.

---

### TR-B5 — 404 "GAME OVER" page

- **Priority:** P0 | **Size:** S | **Wave:** 2 | **Lane:** L7 | **Depends:** A5, A7 | **Closes:** F-07
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create `/404.html` displaying a Night Arcade "GAME OVER — Continue?" screen with a JS countdown back to home, full Tier-0 static recovery links (EN and ES), and an "Insert Coin" button launching Tamal Catch when `TR-G2` exists.

**Context.** Audit `F-07` noted the site lacks a 404 page (`../02-ux-strategy-and-ia.md §3, §5.5`; `../04-technical-architecture.md §3`). GitHub Pages serves only the single root `/404.html` file for missing URLs across both `/` and `/es/*`.

**Do.**

1. Create `404.html` (`layout: base`, `permalink: /404.html`, `lang: en`, `noindex: true`, `sitemap: false`, `page_css: 404`):
   - Render `.tr-gameover.tr-panel` inside `<main id="main">`:
     - `<h1 class="tr-gameover__title" data-gameover-title>{{ i18n.nav.error_404.title }}</h1>` (`GAME OVER`).
     - Static explanation (`i18n.nav.error_404.message`) plus a static Spanish recovery link `<a href="{{ '/es/' | relative_url }}">{{ i18n.nav.error_404.es_hint }}</a>` so Spanish visitors without JS still recover smoothly.
     - `.js-only` arcade prompt (`<p class="tr-gameover__continue">` with `CONTINUE?`, `<span data-countdown aria-live="off">9</span>`, and `<button type="button" class="tr-btn tr-btn--ghost" data-countdown-pause>{{ i18n.nav.error_404.pause_btn }}</button>`).
     - Action buttons:
       - Primary `<a class="tr-btn tr-btn--primary" href="{{ '/' | relative_url }}" data-gameover-home data-sfx="select">{{ i18n.nav.error_404.continue_btn }}</a>`
       - Secondary `<a class="tr-btn tr-btn--secondary" href="{{ '/projects/' | relative_url }}" data-gameover-games>{{ i18n.nav.games }}</a>`
       - Mini-game CTA `<button type="button" class="tr-btn tr-btn--coin js-only" data-game-launch="tamal-catch" data-sfx="coin">{{ i18n.nav.error_404.insert_coin }}</button>`
   - Embed Spanish `site.data.i18n.es.nav.error_404` strings on `data-es-*` attributes so JS localizes `/es/...` 404s cleanly with zero hard-coded strings.
2. Create `assets/css/pages/404.css` (`@layer pages`, loaded via `page_css: 404` or `_data/assets.yml`): centers `.tr-gameover` CRT panel, allocates steady vertical height (`CLS = 0`), and styles countdown digits in `--tr-coin-400`.
3. Create `assets/js/ui/gameover-404.js` (`export function initGameOver404()`):
   - Auto-exits unless `[data-gameover]` exists.
   - If `location.pathname.startsWith('/es/')`, swaps labels and Continue/Games links to the embedded `data-es-*` strings and updates `document.documentElement.lang = 'es'`.
   - Countdown (`9 → 0`, `1000ms` interval): **disabled** under `data-motion="reduced"` / `prefers-reduced-motion: reduce` (shows static prompt without unexpected redirect per WCAG 2.2.1); pauses immediately on Pause click, opening `<dialog>`, or clicking "Insert Coin"; redirects to `homeUrl` when reaching `0` while active.
   - Clicking `[data-game-launch="tamal-catch"]` pauses countdown and dynamically imports `../games/tamal-catch.js` in `try/catch`, calling `openTamalCatchDialog()` when `TR-G2` is present or showing `showToast(comingSoonMsg)` gracefully if `TR-G2` has not landed yet.
4. Append `nav.error_404.*` keys to `_data/i18n/{en,es}.yml` (coordinating wording with `TR-H1`/`TR-H2` `error404.*` keys).

**Files (owns).** `404.html`, `assets/css/pages/404.css`, `assets/js/ui/gameover-404.js` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`nav.error_404.*`, append). _Reads:_ `assets/js/core/sfx.js`, `assets/js/ui/toast.js`, `assets/js/games/tamal-catch.js` (soft, `TR-G2`).

**Acceptance.**

- [x] Built `/404.html` includes `<meta name="robots" content="noindex, nofollow" />` and is absent from `/sitemap.xml`.
- [x] At Tier 0 (JS disabled), displays static GAME OVER copy + working Home (`/`, `/es/`) and Games links with zero dead buttons.
- [x] At Tier 1+ (`data-motion="full"`), counts down `9 → 0` and navigates home unless paused or mini-game launched; with `?motion=reduced`, no auto-redirect occurs.
- [x] "Insert Coin" pauses countdown and launches Tamal Catch cleanly once `TR-G2` exists (and handles pre-`TR-G2` absence without console errors).

**Fallback / a11y notes.** `aria-live="off"` prevents screen readers announcing every second tick; Pause button + reduced-motion bypass comply with WCAG 2.2.1 (Timing Adjustable).

**Out of scope.** Building Tamal Catch itself (`TR-G2`) or duplicating `es/404.html` (GitHub Pages only routes 404s to `/404.html`).

**Handoff.** `TR-A5` wires conditional `initGameOver404()` in `core/main.js` when `[data-gameover]` is present; `TR-G2` verifies `/404.html` "Insert Coin" end-to-end.

**Handoff note — TR-B5 — Wave 2 M7 + M9 Integration — 2026-12-11**

- Delivered `404.html`, `assets/css/pages/404.css` (via `page_css: 404`), `assets/js/ui/gameover-404.js` (`initGameOver404()` wired in `core/main.js`), and canonical `error404.*` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Verified built `/tmp/tr-verify-site/404.html` (`noindex, nofollow`, absent from `sitemap.xml`, `check-links` clean, soft `tamal-catch.js` fallback).

---

### TR-B6 — SEO & meta: hreflang, OG/Twitter, sitemap, feed, manifest, robots

- **Priority:** P0 | **Size:** S | **Wave:** 2 | **Lane:** L1 | **Depends:** A5, H2 | **Closes:** F-07
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Wire verified `github-pages` SEO/sitemap support, add `ref`-paired `hreflang` and `canonical` tags, `1200×630` Open Graph + Twitter Cards per page, `robots.txt`, and dark Night Arcade `manifest.webmanifest` theme colors.

**Context.** Audit `F-07` flagged missing `hreflang`, sitemap/feed configuration, square-logo OG cards, white manifest `theme_color`, and missing `robots.txt`. `Gemfile.lock` confirms `github-pages 233` bundles `jekyll-seo-tag 2.9.1`, `jekyll-sitemap 1.4.0`, and `jekyll-feed 0.18.0`.

**Do.**

1. Create `_includes/seo.html` (included in `_includes/head.html` via `TR-A5` / L2):
   - Compute `is_noindex = page.noindex or page.itch_only`. If true, emit `<meta name="robots" content="noindex, nofollow" />` (`TR-D3` `itch_only` rule) and skip `hreflang` alternates.
   - Always emit `<link rel="canonical" href="{{ page.url | absolute_url }}" />`.
   - On indexable pages, invoke `{% include helpers/lang-pair.html %}` (`TR-H2`) and emit `<link rel="alternate" hreflang="en" href="{{ lang_pair_en_url | absolute_url }}">` (when non-nil), `<link rel="alternate" hreflang="es" href="{{ lang_pair_es_url | absolute_url }}">` (when non-nil), and `<link rel="alternate" hreflang="x-default" href="{{ lang_pair_en_url | default: page.url | absolute_url }}">` (never emit broken alternate links for untranslated pages).
   - Emit Open Graph & Twitter tags (preventing duplicates if `{% seo title=false %}` is used — or output clean Liquid tags directly so `<title>`/`<meta name="description">` in `head.html` are never duplicated):
     - `og:type` (`article` on game/news or `website`), `og:site_name`, `og:locale` (`en_US` / `es_MX`), `og:url`, `og:title`, `og:description`, `twitter:card` = `summary_large_image`, `twitter:title`, `twitter:description`.
     - Resolve `og_img = page.og_image | default: page.image.path | default: '/assets/img/og/default.png'` (`1200×630` PNG generated by `TR-D6`). Emit `og:image`, `og:image:width` (`1200`), `og:image:height` (`630`), `og:image:alt`, and `twitter:image`.
   - Emit Atom feed autodiscovery `<link rel="alternate" type="application/atom+xml" title="{{ site.title }}" href="{{ '/feed.xml' | absolute_url }}">`.
2. Reconcile `_config.yml` plugins (`TR-A1` already verified `github-pages 233` bundles `jekyll-sitemap 1.4.0`, `jekyll-seo-tag 2.9.1`, and `jekyll-feed 0.18.0`):
   - Enable `jekyll-sitemap` (with `defaults:` excluding `404.html` and `styleguide*` via `sitemap: false`).
   - **Feed plugin check (critical):** `jekyll-feed 0.18.0` reads only `site.posts` or configured `feed.collections`, NOT `_data/news.yml` (`TR-G4`). Because `TR-G4` and `TR-C4` read `_data/news.yml`, do **not** enable `jekyll-feed` on `/feed.xml` (omit `jekyll-feed` from `plugins:` or isolate it) so `TR-G4`'s Liquid `/feed.xml` over `_data/news.yml` populates real `<entry>` items instead of an empty feed.
3. Create `/robots.txt`:
   ```txt
   User-agent: *
   Allow: /
   Disallow: /styleguide/
   Sitemap: https://tamalrosita.com/sitemap.xml
   ```
4. Update `manifest.webmanifest` (coordinating icon paths with `TR-F7` in L6):
   - Set `"theme_color": "#1C0D2F"`, `"background_color": "#1C0D2F"`, `"start_url": "/"`, `"display": "standalone"`, and reference `/assets/img/icons/icon-192.png`, `icon-512.png`, and `icon-512-maskable.png` once `TR-F7` creates them.

**Files (owns).** `_includes/seo.html`, `robots.txt` (create); `_config.yml`, `manifest.webmanifest` (modify, sharing `manifest.webmanifest` icon paths with `TR-F7`). _Reads:_ `_includes/helpers/lang-pair.html`, `_includes/head.html`, `Gemfile.lock`, `_projects/*.md`.

**Acceptance.**

- [x] `bundle exec jekyll build` completes cleanly under `github-pages` 233 with `/sitemap.xml` excluding `/404.html`, `/styleguide/`, and `hidden: true` games.
- [x] Indexable pages emit one `canonical`, accurate `hreflang="en|es|x-default"` alternates (no broken links on untranslated pages), `twitter:card="summary_large_image"`, and `1200×630` `og:image` tags with zero duplicate `<meta>`/`<title>` tags. _(Fallback `/assets/tamal-rosita-logo.png` omits `1200×630` dimensions until `TR-D6` populates `og_image`.)_
- [x] `itch_only` / `noindex` pages output `<meta name="robots" content="noindex, nofollow" />`.
- [x] `manifest.webmanifest` validates as JSON with `"theme_color": "#1C0D2F"` and `/robots.txt` advertises `/sitemap.xml`.

**Fallback / a11y notes.** Build-time static HTML metadata; works identically at Tier 0 (no JS).

**Out of scope.** Generating per-game OG PNGs (`TR-D6`), exporting favicon binaries (`TR-F7`), or generating `/feed.xml` entries from `_data/news.yml` (`TR-G4`).

**Handoff.** Confirm `_includes/head.html` (L2/`TR-A5`) includes `{% include seo.html %}` cleanly, coordinate `manifest.webmanifest` icon paths with `TR-F7`, and confirm `og_image` contract with `TR-D6`.

**Handoff note — TR-B6 — Wave 2 M1 + M9 Integration — 2026-12-11**

- Delivered `_includes/seo.html` (wired as single source of truth in `_includes/head.html`), `robots.txt`, and updated `manifest.webmanifest` (`theme_color`/`background_color: "#1C0D2F"`).
- Verified on `/tmp/tr-verify-site/` (`projects/naia/`, `projects/frutiger-escape/`, `console/`, `news/`, `404.html`, `sitemap.xml`, `check-links.mjs`). `og:image` upgrades to `1200×630` once `TR-D6` lands; app icons upgrade in `TR-F7`.
