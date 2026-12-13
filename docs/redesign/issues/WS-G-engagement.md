# WS-G — Engagement & Return-Visit Systems

> Lane(s): L1 (`TR-G6`), L2 (`TR-G1`, `TR-G3`, `TR-G5`), L3 (`TR-G4`), L7 (`TR-G2`) · Owns: `_data/{trophies,news}.yml`, `_includes/components/{trophy-shelf,tamal-catch,cheat-dialog,outbound-cta}.html`, `_layouts/news.html`, `news/index.html`, `es/news/index.html`, `feed.xml`, `assets/css/components/{trophy-shelf,tamal-catch,cheat-dialog,outbound-cta}.css`, `assets/css/pages/news.css`, `assets/js/core/{profile,trophies}.js`, `assets/js/games/tamal-catch.js`, `assets/js/ui/{konami,welcome-back,outbound}.js` · Reads: `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../10-decisions.md`
> Workstream goal: Deliver ethical, strictly local return-visit and delight features — the 8-trophy progression shelf, an accessible 30-second Canvas-2D mini-game, reduced-motion-safe easter eggs, a bilingual devlog with Atom feed, smart welcome-back indicators, and structured outbound CTA tracking.
> Shared rules for this workstream: Every storage read/write (`tr.profile.v1`, `sessionStorage`) MUST be `try/catch` wrapped with in-memory fallback (`FB-8`) and clearable via Options ("Reset local data"); Tier 0 (no JS) remains clean and readable; all user copy lives in `_data/i18n/{en,es}.yml` under `trophy.*` / `toast.*` (plus `news.*` reserved by `TR-H2`).

## Issues

### TR-G1 — Local profile + trophies engine + trophy shelf
- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L2 | **Depends:** A4, A6 | **Closes:** F-04
- **Status:** done   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the safe-wrapped local profile persistence layer (`profile.js`), the 8-trophy unlock engine (`trophies.js`) reading `_data/trophies.yml`, `tr:trophy` toast/SFX triggers, and the Trophy Shelf UI mounted inside the Options dialog.

**Context.** Closes `F-04` (lack of return-visit persistence) ethically per `D-23` (`../02-ux-strategy-and-ia.md §7`; `../04-technical-architecture.md §4.2–4.5`; `../05-assets.md §2.3 U-07`). Populates the `<section data-trophy-shelf hidden></section>` hook prepared by `TR-A6` in `_includes/components/settings-dialog.html`.

**Do.**
1. Create `_data/trophies.yml` defining all 8 trophies (`id`, `icon`, `secret`, `order`, `i18n_key`):
   - `first-boot`: Unlock on `tr:bootdone` (`TR-C1`) or on initial page load if boot overlay is skipped (`data-motion="reduced"` / non-home entry).
   - `theme-hopper`: Unlock once resolved themes `night`, `dmg`, and `day` have all been recorded via `tr:settings` (and initial boot theme).
   - `cart-collector`: Unlock when `Object.keys(profile.seen).length >= 5` (distinct game slugs recorded on `/projects/<slug>/` views via `[data-game-slug]` or `tr:select` inspection).
   - `night-owl`: Unlock when a page loads between `00:00` and `04:59` local time (`const h = new Date().getHours(); h >= 0 && h < 5`).
   - `konami`: `secret: true`; unlocks on `tr:konami` (`TR-G3`).
   - `high-scorer`: Unlock when Tamal Catch (`TR-G2`) reaches Arcade score `>= 10` (`tr:minigame-score`).
   - `explorer`: Unlock once all 4 core site sections (`home`, `library`, `console`, `about`, marked via `<main data-section="...">`) have been visited.
   - `completionist`: Unlock automatically whenever the other 7 trophies are all unlocked.
2. Create `assets/js/core/profile.js`:
   - Reads/writes `localStorage['tr.profile.v1']` inside `try/catch` (`FB-8` in-memory fallback when storage is blocked).
   - Extends `04 §4.2` schema compatibly: `{ firstVisit: ISO, lastVisit: ISO, visits: int, trophies: { id: ISO }, hiscores: { tamalCatch: int }, seen: { gameSlug: true }, themes: { night?: true, dmg?: true, day?: true }, sections: { home?: true, ... } }`.
   - **Session boundary snapshot**: on first load in a session (`!sessionStorage.getItem('tr.session.active')`, `try/catch`), captures `previousVisit = data.lastVisit` in memory + `sessionStorage['tr.session.prevVisit']` BEFORE overwriting `data.lastVisit = new Date().toISOString()` and incrementing `data.visits` (consumed by `TR-G5`).
   - Exports `getProfile()`, `getPreviousVisit()`, `recordTheme(theme)`, `recordGameSeen(slug)`, `recordSectionSeen(section)`, `recordHiscore(gameId, score)`, `unlockTrophy(id)`, and `resetProfile()`.
   - Subscribes to `settings.reset({ all: true })` / `tr:settings` reset (`TR-A6` removes `tr.*` keys) to wipe in-memory profile and emit `tr:profile-reset`.
3. Create `assets/js/core/trophies.js` (`export function initTrophies()`, `unlock(id)`, `isUnlocked(id)`, `getAll()`):
   - Reads trophy list from embedded JSON `<script type="application/json" id="tr-trophies-data">` (rendered from `site.data.trophies` + localized `trophy.*` strings).
   - Hooks `tr:bootdone`, `tr:settings`, `tr:konami`, `tr:minigame-score`, `tr:profile-reset`, page `[data-section]` / `[data-game-slug]`, and `[data-trophy="id"]` (`IntersectionObserver` + click delegation per `04 §4.5`).
   - On first unlock of `id`: stores ISO timestamp, dispatches `document.dispatchEvent(new CustomEvent('tr:trophy', { detail: { id } }))`, plays `sfx.play('coin')`, triggers `showToast(...)` (`ui/toast.js`, `--tr-coin-400` styling), and evaluates `completionist`.
4. Create `_includes/components/trophy-shelf.html` and `assets/css/components/trophy-shelf.css` (registered in `_data/assets.yml`), mounted inside `TR-A6`'s `<section data-trophy-shelf>` in `_includes/components/settings-dialog.html`:
   - Shows count `Trophies (N / 8)` and grid of 8 tiles using `U-07` `24×24` sprites (`assets/img/ui/trophies/trophy-<id>.png` + `trophy-locked.png` with `.tr-pixel`), title, unlock condition (masked `"???"` for locked `secret: true` trophies), and unlock date when earned. Updates live on `tr:trophy` and `tr:profile-reset`.
5. Append `trophy.*` and `toast.trophy_unlocked` strings to `_data/i18n/{en,es}.yml`.

**Files (owns).** `_data/trophies.yml`, `_includes/components/trophy-shelf.html`, `assets/css/components/trophy-shelf.css`, `assets/js/core/profile.js`, `assets/js/core/trophies.js` (create); `_includes/components/settings-dialog.html` (populate `[data-trophy-shelf]`, same L2 lane), `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`trophy.*`, `toast.*`, append). *Reads:* `assets/js/core/{settings,sfx}.js`, `assets/js/ui/toast.js`.

**Acceptance.**
- [x] All 8 trophies unlock accurately under their trigger conditions, store ISO timestamps in `tr.profile.v1.trophies`, fire `tr:trophy { id }` once only, and display a `role="status"` toast + `'coin'` SFX (when sound on).
- [x] Earning the 7 base trophies immediately unlocks `completionist` (`8 / 8` displayed on the Options Trophy Shelf).
- [x] With `localStorage` and `sessionStorage` blocked (`FB-8`), zero exceptions occur and in-memory state still tracks session unlocks.
- [x] `Options -> Reset local data` wipes `tr.profile.v1` and resets the Trophy Shelf to `0 / 8`.
- [x] Shelf hides cleanly at Tier 0 (JS disabled) and passes contrast/focus checks across `night`, `dmg`, `day`, and `forced-colors`.

**Fallback / a11y notes.** Hidden inside `.js-only` Options `<dialog>` at Tier 0. Each trophy item exposes full unlocked/locked text via DOM/ARIA (never colour-only).

**Out of scope.** Creating `24×24` trophy PNG files (`TR-F4` supplies `U-07`), Konami listener (`TR-G3`), or Tamal Catch gameplay (`TR-G2`).

**Handoff.** `TR-A5` imports and calls `initTrophies()` in `core/main.js`; `TR-G2`, `TR-G3`, `TR-G5` consume `profile.js` / `trophies.js` APIs; `TR-I6` listens to `tr:trophy`.

**Handoff note — TR-G1 — Wave 2 Slice 2 (L2) — 2026-12-12**
- Delivered `_data/trophies.yml`, `assets/js/core/{profile,trophies}.js` (wired in `core/main.js`), `_includes/components/trophy-shelf.html`, `assets/css/components/trophy-shelf.css` (registered in `_data/assets.yml`), mounted in `settings-dialog.html`, `trophy.{secret_mask,count_label}` EN/ES keys, and `tools/test-trophies.mjs` (`6/6` passing). Verified live 8-trophy shelf rendering inside Options dialog in Chromium.
- Gate 1/2 fixes (`2026-12-13`): Removed the redundant `tr:settings` wipe-detection listener (and unused `persistedToLocalStorage` flag) from `bindSettingsResetSync()` in `assets/js/core/profile.js`, retaining only the `tr:settings-reset` (`event?.detail?.all === true`) listener so `settings.reset({ all: true })` invokes `resetProfile()` and emits `tr:profile-reset` strictly once (including under `FB-8` blocked storage). Also fixed `tr:settings-reset` -> `tr:settings` event ordering in `assets/js/core/settings.js` (`reset({ all: true })`) and moved theme-suppression from `onProfileReset` to `onSettingsReset` in `assets/js/core/trophies.js` so reset never spuriously unlocks `theme-hopper` or drops a subsequent synchronous `settings.set({ theme })`.

---

### TR-G2 — Mini-game "Tamal Catch"
- **Priority:** P1 | **Size:** L | **Wave:** 2 | **Lane:** L7 | **Depends:** A5, F8, G1 | **Closes:** F-04
- **Status:** done   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build "Tamal Catch", a 30-second Canvas-2D one-button/touch/keyboard mini-game with persistent high score, automatic pause on hidden tab, Chill Mode, Skip control, and a reduced-motion Game & Watch variant.

**Context.** Provides a playful return-visit hook launched from the footer (`TR-B2`) and 404 screen (`TR-B5`) (`../02-ux-strategy-and-ia.md §7`; `../04-technical-architecture.md §2, §4.2, §4.4`).

**Do.**
1. Create `_includes/components/tamal-catch.html` (`<dialog class="tr-dialog tr-minigame-dialog" data-minigame-dialog aria-labelledby="tr-minigame-title">`) and `assets/css/components/tamal-catch.css` (`@layer components`, register in `_data/assets.yml`):
   - Header: title (`Tamal Catch`), mode toggle (`Arcade 30s` / `Chill Mode`), Close/Skip button (`>= 44×44` px).
   - HUD bar: `Score`, `Best`, `Time` (`30.0s` or `∞`), `Pause` button, and `aria-live="polite"` status banner.
   - Stage: `160×144` Canvas (`10:9` ratio scaled cleanly with `.tr-pixel`), optional touch left/right or single-button tap bar (`>= 48px` height), and a prominent `Skip` button (`Esc` / `Skip`).
2. Create `assets/js/games/tamal-catch.js` (`export function mountTamalCatch(containerEl)`, `export function openTamalCatchDialog()`):
   - **Theme-reactive Canvas**: internal `160 × 144` px (`ctx.imageSmoothingEnabled = false`); reads `--tr-bg-deep`, `--tr-surface`, `--tr-ink-50`, `--tr-accent`, `--tr-accent-2`, `--tr-coin-400`, `--tr-ok-400` via `getComputedStyle(document.documentElement)` and refreshes on `tr:settings`.
   - **Game loop & visibility pause**: fixed-timestep `60 Hz` accumulator (`FIXED_DT = 1/60`, clamping `frameDt <= 0.05`). Subscribes to `visibilitychange` (and `blur` / `<dialog>` close): whenever `document.hidden === true` during active play, cancels `rAF`, freezes clock, and shows "PAUSED" until resumed manually.
   - **Controls**:
     - Directional: `ArrowLeft`/`ArrowRight`, `A`/`D`, pointer/touch drag, or mobile left/right pad buttons.
     - **True one-button control**: pressing `Space` / `Enter` (while canvas/button focused) or tapping the single-button mode button reverses horizontal plate direction (with wall bounce at `[8, 152]`).
     - `P` pauses; `Esc` or `Skip` exits and restores caller focus.
   - **Entities & Art needs**: draw crisp procedural `OffscreenCanvas` / offscreen `<canvas>` pixel-art sprites at module init (zero external image blocker; optionally swap in `TR-F2b` pixel sprites if approved):
     - `plate` (player): `36 × 8` px at `y = 128`, speed `110 px/s`.
     - `tamal` (Rosa): `12 × 12` px, `+1` pt, base fall `42 px/s`.
     - `goldenTamal` (Elote Dorado, ~12 % spawn chance after `6s`): `12 × 12` px (`--tr-coin-400`), `+3` pts, `1.25×` speed.
     - `chile` (Chile Quemado hazard, ~15 % spawn chance after `8s`, **Arcade mode only**): `10 × 12` px, `-2` pts (clamped `>= 0`), never ends the clock.
   - **Difficulty curve (Arcade 30 s)**:
     - Phase 1 (`0–10s`): spawn interval `950 ms`, fall speed `42–52 px/s`, max `2` items, tamales only.
     - Phase 2 (`10–20s`): spawn interval `700 ms`, fall speed `55–72 px/s`, golden + chile unlocked, max `3` items.
     - Phase 3 (`20–30s`): spawn interval `480 ms`, fall speed `75–96 px/s`, max `4` items.
   - **Accessible modes**:
     - **Chill Mode (`non-timed`)**: infinite timer (`∞`), zero `chile` hazards, calm steady fall speed (`40 px/s`, `1100 ms` spawn, max `2` items).
     - **Skip**: exits cleanly at any point (returning focus to launcher button on 404 or footer).
     - **Reduced-motion variant** (`html[data-motion="reduced"]` or `prefers-reduced-motion: reduce`): items step down **5 discrete LCD Game & Watch vertical rows** every `450 ms` (zero continuous scroll, zero bounce/particles/shake), and highlights Chill Mode option by default while keeping Arcade playable.
   - **SFX names (`core/sfx.js`)**: `'boot'` (start), `'move'` (mode/direction flip), `'select'` (tamal catch), `'coin'` (golden tamal / new hiscore), `'error'` (chile hit / time up), `'back'` (pause / skip).
   - **High score & trophy hook**: saves Arcade best to `tr.profile.v1.hiscores.tamalCatch` via `profile.recordHiscore('tamalCatch', score)` (soft import with `try/catch` `localStorage` fallback if `TR-G1` is unavailable), emits `tr:minigame-score` `{ game: 'tamalCatch', score, mode, best }`, and triggers `high-scorer` when Arcade `score >= 10`.
3. Delegate `[data-game-launch="tamal-catch"]` clicks globally (or in `core/main.js` lazy-importing `games/tamal-catch.js` on click so initial page JS stays `<= 25 KB` gz!), and append `trophy.minigame.*` / `toast.*` strings in `_data/i18n/{en,es}.yml`.

**Files (owns).** `_includes/components/tamal-catch.html`, `assets/css/components/tamal-catch.css`, `assets/js/games/tamal-catch.js` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (append). *Reads:* `assets/js/core/sfx.js`, `assets/js/core/settings.js`, `assets/js/core/profile.js` (soft, `TR-G1`).

**Acceptance.**
- [x] Launches inside `<dialog>` from both footer (`TR-B2`) and `/404.html` (`TR-B5`), trapping Tab focus and returning focus on `Esc` or `Skip`.
- [x] Playable end-to-end using only `Space` (one-button), only `←/→`, or only touch; `30 s` Arcade difficulty ramps at `10 s` and `20 s`, saves `tr.profile.v1.hiscores.tamalCatch`, and score `>= 10` unlocks `high-scorer`.
- [x] Switching tabs (`document.hidden`) pauses timer and loop immediately without losing game state.
- [x] Chill Mode runs untimed with zero hazards; `?motion=reduced` renders discrete stepped LCD ticks with zero flashes or particle bursts.
- [x] Works at Tier 1 (`?fx=1`, no WebGL) across `night`, `dmg`, `day` themes and `360×740` / `1280×800` viewports.

**Fallback / a11y notes.** Hidden at Tier 0 (`.js-only`); `Skip` button, untimed `Chill Mode`, and `aria-live="polite"` round announcements (never announcing every frame) ensure full accessibility.

**Out of scope.** WebGL/3D effects, external audio files, or server-side leaderboards (`D-23`).

**Handoff.** `TR-A5` includes `components/tamal-catch.html` (or dynamic-imports `games/tamal-catch.js` on `[data-game-launch="tamal-catch"]`); `TR-G1` listens to `tr:minigame-score`.

**Handoff note — TR-G2 — Wave 2 Slice 2 (L7) — 2026-12-12**
- Delivered `_includes/components/tamal-catch.html` (mounted in `_layouts/base.html`), `assets/css/components/tamal-catch.css` (registered in `_data/assets.yml`), `assets/js/games/tamal-catch.js` (lazy-imported via `[data-game-launch="tamal-catch"]` in `core/main.js`), `trophy.minigame.*` EN/ES keys, and `tools/test-tamal-catch.mjs` (`9/9` passing). Verified dialog launch live in Chromium.

---

### TR-G3 — Easter eggs: Konami, mascot click, cheat-code list
- **Priority:** P1 | **Size:** S | **Wave:** 3 | **Lane:** L2 | **Depends:** G1 | **Closes:** –
- **Status:** todo   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Implement `konami.js`, interactive hero mascot click puffs + SFX, and a `?` Cheat Codes `<dialog>` — all synchronized with `trophies.js` and strictly respecting reduced motion.

**Context.** Implements the non-intrusive studio easter eggs described in `../02-ux-strategy-and-ia.md §7`, `../03-art-direction.md §7`, and `../04-technical-architecture.md §4.3–4.4`. Uses `[data-mascot-trigger]` added by `TR-C2`.

**Do.**
1. Create `assets/js/ui/konami.js` (`export function initEasterEggs()`):
   - **Konami listener**: detects `['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a']` (case-insensitive; ignores editable fields `input, textarea, select, [contenteditable]`).
     - Emits `document.dispatchEvent(new CustomEvent('tr:konami'))`, calls `trophies.unlock('konami')`, plays `sfx.play('coin')`, shows `showToast(konamiMsg)`, and sets `document.documentElement.dataset.konami = 'active'` for `10000ms` (cleared on timeout).
   - **Mascot click (`[data-mascot-trigger], [data-mascot]`)**: plays `sfx.play('select')` (and `'coin'` on every 5th tap) and toggles `data-puff="true"` on the mascot container for `600ms` (CSS steam puff under `data-motion="full"`, static pixel bubble badge for `1200ms` under `data-motion="reduced"`). Never hijacks `<a href>` navigation on the HUD brand link.
   - **`?` Cheat-code list dialog**: pressing `?` outside editable inputs and open modals opens `<dialog data-cheat-dialog>` via `.showModal()`, trapping focus and returning focus on `Esc` or Close; also supports `[data-cheat-open]` button trigger placed subtly in Options/Footer for touch and screen-reader parity.
2. Create `_includes/components/cheat-dialog.html` and `assets/css/components/cheat-dialog.css` (`@layer components`, register in `_data/assets.yml`):
   - Native `<dialog class="tr-dialog tr-panel" data-cheat-dialog aria-labelledby="tr-cheat-title">` listing Konami code, Mascot boop, `O` Options, `←/→` Carousel, `?` Cheats, and Tamal Catch mini-game, updating unlocked status from `profile.trophies`.
   - Konami CSS rules:
     - `html[data-konami="active"][data-motion="full"]`: slow `10s` linear `hue-rotate` cycle (`<= 0.1 Hz`, never flashing) scoped to decorative elements (`.tr-fx-canvas`, `.tr-hud-nav__brand`, `.tr-btn--primary` border), keeping text readable.
     - `html[data-konami="active"][data-motion="reduced"]` and `@media (prefers-reduced-motion: reduce)`: zero `hue-rotate` animation — applies a static stepped `--tr-coin-400` highlight border on the HUD bar for `10s`.
3. Append `trophy.cheats.*` and `toast.konami` strings to `_data/i18n/{en,es}.yml` and wire `initEasterEggs()` in `core/main.js` (`TR-A5`).

**Files (owns).** `_includes/components/cheat-dialog.html`, `assets/css/components/cheat-dialog.css`, `assets/js/ui/konami.js` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (append). *Reads:* `assets/js/core/{trophies,sfx,settings}.js`, `assets/js/ui/toast.js`, `_includes/home/hero.html` (`TR-C2`).

**Acceptance.**
- [ ] Entering ↑ ↑ ↓ ↓ ← → ← → B A fires `tr:konami`, unlocks `konami` trophy, plays `'coin'` (when sound on), and activates 10 s Konami styling.
- [ ] Under `?motion=reduced`, Konami mode applies static `--tr-coin-400` highlight (no hue rotation) and mascot boop shows static badge without steam animation.
- [ ] Pressing `?` opens the focus-trapped Cheat Codes `<dialog>`, `Esc` closes and restores focus, and `[data-cheat-open]` works via pointer/touch.
- [ ] Zero errors at Tier 0 (no JS) and Tier 1 (`?fx=1`).

**Fallback / a11y notes.** Native `<dialog>` provides focus trapping; all effects obey `<= 3 Hz` flash limits (WCAG 2.3.1) and reduced-motion rules.

**Out of scope.** Hero mascot DOM markup (`TR-C2`) or WebGL shader Konami uniform (`TR-E2` optional).

**Handoff.** `TR-A5` includes `components/cheat-dialog.html` and calls `initEasterEggs()` in `core/main.js`; `TR-A6` optionally places a `[data-cheat-open]` hint link inside Options.

---

### TR-G4 — News data + devlog page + Atom feed
- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** A5, H2 | **Closes:** F-04, F-07
- **Status:** done   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create `_data/news.yml` using a bilingual schema shared with the Home "What's New" strip (`TR-C4`), publish `/news/` and `/es/news/` devlog index pages, and emit a populated Atom 1.0 feed at `/feed.xml`.

**Context.** Addresses `F-04` (nothing new between visits) and `F-07` (missing feed; `../02-ux-strategy-and-ia.md §3–4, §7`). Note: `jekyll-feed 0.18.0` only reads `site.posts` or configured collections (not `_data/news.yml`), so generating `/feed.xml` via Liquid directly over `_data/news.yml` keeps one single source of truth shared with `TR-C4`.

**Do.**
1. Create `_data/news.yml` matching the exact schema read by `TR-C4` (`id`, `date`, `tag`, `title.{en,es}`, `text.{en,es}`, `link.{en,es}|string`):
   ```yaml
   - id: "2026-12-station-reboot"
     date: "2026-12-09"
     tag: "devlog"                # release | devlog | console | jam | event
     title:
       en: "Welcome to the Tamal Station"
       es: "Bienvenido a Tamal Station"
     text:
       en: "New Night Arcade home, full 15-game catalog, and our custom Pi consoles & handhelds."
       es: "Nuevo diseño Night Arcade, catálogo de 15 juegos y nuestra consola Pi."
     link:
       en: "/console/"
       es: "/es/console/"
   ```
   Seed 3–4 truthful initial milestone items (site reboot, NAIA MGWJ 2026, Tamal Station prototype teaser).
2. Create `_layouts/news.html` (extending `base.html`) and `assets/css/pages/news.css` (`@layer pages`, register in `_data/assets.yml`):
   - Reads `site.data.news | sort: 'date' | reverse`.
   - Resolves `item.title[page.lang] | default: item.title.en`, `item.text[page.lang] | default: item.text.en`, and `item.link[page.lang] | default: item.link` (when string).
   - Renders `.tr-news-list` where every item includes `data-news-item data-news-id="{{ item.id }}" data-news-date="{{ item.date }}"` and `<span class="tr-badge tr-badge--coin" data-news-badge hidden>` matching `TR-C4`/`TR-G5` hooks verbatim.
   - Body copy in `Atkinson Hyperlegible` (`>= 16px`, `max-width: 65ch`); header includes an Atom feed subscribe link (`/feed.xml`).
3. Create `news.html` (`layout: news`, `permalink: /news/`, `lang: en`, `ref: news`, `i18n_key: news`, `page_css: news`) and `es/news.html` (`layout: news`, `permalink: /es/news/`, `lang: es`, `ref: news`, `i18n_key: news`, `page_css: news`).
4. Create `feed.xml` (`layout: null`, `permalink: /feed.xml`, `sitemap: false`) rendering valid W3C Atom 1.0 XML (`xmlns="http://www.w3.org/2005/Atom"`) over `site.data.news | sort: 'date' | reverse | slice: 0, 20` (using `xml_escape`, `date_to_xmlschema`, and `absolute_url`, coordinated with `TR-B6` so `jekyll-feed` does not overwrite `/feed.xml` with an empty feed).
5. Ensure `news.*` keys exist in `_data/i18n/{en,es}.yml` (`TR-H2` reserves `news.*`; add page title, description, Atom feed label, tag labels, empty fallback).

**Files (owns).** `_data/news.yml`, `_layouts/news.html`, `news.html`, `es/news.html`, `feed.xml`, `assets/css/pages/news.css` (create); `_data/assets.yml`, `_data/i18n/{en,es}.yml` (`news.*`, append). *Reads:* `../02-ux-strategy-and-ia.md §3–4`, `_includes/home/whats-new.html` (`TR-C4`).

**Acceptance.**
- [x] `/news/` and `/es/news/` render all entries reverse-chronologically at Tier 0 (no JS), cross-link via `ref: news` in `hreflang` (`TR-B6`) and footer navigation (`TR-B2`).
- [x] `/feed.xml` renders valid Atom 1.0 XML with populated `<entry>` nodes matching `_data/news.yml` (4 entries verified).
- [x] Every item carries `data-news-item`, `data-news-id`, `data-news-date`, and hidden `[data-news-badge]` identical to `TR-C4`.
- [x] `TR-C4` "What's New" strip renders the top 3 items cleanly from `_data/news.yml` without duplication.

**Fallback / a11y notes.** Full static semantic list (`<h1>`, `<article>`/`<ul>`, `<time datetime="YYYY-MM-DD">`) works with zero JS and passes WCAG AA contrast across all 3 themes.

**Out of scope.** Home strip CSS/HTML (`TR-C4`), runtime `NEW` badge reveal (`TR-G5`), or `_config.yml` edits (`TR-B6` L1).

**Handoff.** Notify `TR-C4` (L4) that `_data/news.yml` matches its expected `title[lang]` / `text[lang]` / `link` schema, `TR-G5` (L2) of `[data-news-badge]` hooks, and `TR-B6` (L1) to keep `jekyll-feed` disabled so `/feed.xml` is preserved.

**Handoff note — TR-G4 — Wave 2 M3 + M9 Integration — 2026-12-11**
- Delivered `_data/news.yml` (4 milestone entries using `15` games), `_layouts/news.html`, `news.html` (`/news/`), `es/news.html` (`/es/news/`), `feed.xml` (`/feed.xml`), `assets/css/pages/news.css` (via `page_css: news`), and `news.*` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Verified rendered `/news/`, `/es/news/`, `/feed.xml` (4 `<entry>` items), `check-i18n.mjs`, and `check-links.mjs`. Marked `review` pending `TR-C4` ("What's New" home strip) integration.

**Handoff note — TR-G4 (Promoted to `done`) — Wave 2 Slice 2 — 2026-12-12**
- Verified `_includes/home/whats-new.html` (`TR-C4`) renders strictly top 3 entries in EN & ES with identical `[data-news-item]` / `[data-news-badge hidden]` hooks alongside `/news/`, `/es/news/`, and `/feed.xml` (4 entries). Verified `/news/` & `/es/news/` live in Chromium (`0` errors, `0` overflow).

---

### TR-G5 — Welcome-back toast & NEW badges
- **Priority:** P1 | **Size:** S | **Wave:** 3 | **Lane:** L2 | **Depends:** G1, G4 | **Closes:** F-04
- **Status:** todo   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Greet returning visitors once per session via a localized status toast counting unread updates since `lastVisit`, and reveal `NEW` badges on qualifying news items while handling first visits, clock skew, and blocked storage cleanly.

**Context.** Completes the returning-visitor loop (`F-04`; `../02-ux-strategy-and-ia.md §7`; `../04-technical-architecture.md §4.2`). Reads `getPreviousVisit()` from `TR-G1` and marks `[data-news-badge]` hooks rendered by `TR-C4` and `TR-G4`.

**Do.**
1. Create `assets/js/ui/welcome-back.js` (`export function initWelcomeBack()`):
   - Read `prevVisit = profile.getPreviousVisit()` and `currentProfile = profile.getProfile()` (`TR-G1`).
   - **Edge case — First visit or Storage blocked (`FB-8`)**: if `!prevVisit` or `currentProfile.visits <= 1`, exit immediately (no welcome toast; all `[data-news-badge]` stay `hidden`).
   - **Edge case — Clock skew / corrupt timestamp**: parse `prevMs = Date.parse(prevVisit)` and `nowMs = Date.now()`. If `Number.isNaN(prevMs)` or `prevMs > nowMs`, treat as invalid (exit cleanly, avoid `"NaN"` / `"Invalid Date"` / negative deltas, and ensure `profile.js` clamps `lastVisit` to `nowMs`).
   - **`NEW` badge evaluation**:
     - Derive ISO date cutoff `prevDateStr = new Date(prevMs).toISOString().slice(0, 10)` and `maxValidMs = nowMs + 86400000`.
     - For each `[data-news-item][data-news-date]`: parse `itemDateStr` (`YYYY-MM-DD`); verify valid format and `Date.parse(itemDateStr + 'T00:00:00Z') <= maxValidMs`. If `Date.parse(itemDateStr + 'T23:59:59Z') > prevMs`, unhide `[data-news-badge]` (`badge.hidden = false`) and increment `newCount`.
   - **Once-per-session welcome toast**:
     - Check `sessionStorage.getItem('tr.session.welcomed')` in `try/catch`; if `'1'`, skip toast (still keep `NEW` badges visible during the session!).
     - Otherwise set `sessionStorage.setItem('tr.session.welcomed', '1')`.
     - Format `prevVisit` safely via `Intl.DateTimeFormat(document.documentElement.lang || 'en', { day: 'numeric', month: 'short' })` (fallback to `prevDateStr`).
     - If `newCount > 0`, show `toast.welcome_back` (with `{count}` and `{date}` substituted); else if `nowMs - prevMs >= 1800000` (30+ min since prior session), show `toast.welcome_plain`. Pass `duration: 6000` to `showToast(...)`.
2. Append/verify `toast.welcome_back` and `toast.welcome_plain` in `_data/i18n/{en,es}.yml` (matching `TR-H1` copy `{count}`/`{date}` tokens) and call `initWelcomeBack()` after `initTrophies()` in `core/main.js` (`TR-A5`).

**Files (owns).** `assets/js/ui/welcome-back.js` (create); `_data/i18n/{en,es}.yml` (`toast.*`, append/verify). *Reads:* `assets/js/core/profile.js` (`TR-G1`), `assets/js/ui/toast.js` (`TR-A7`), `_includes/home/whats-new.html` (`TR-C4`), `_layouts/news.html` (`TR-G4`).

**Acceptance.**
- [ ] First visit (`tr.profile.v1` empty) displays zero welcome toast and keeps all `[data-news-badge]` hidden.
- [ ] Returning visit (`previousVisit` older than `>= 1` news date) reveals `NEW` badges on those items and displays the welcome-back toast once per session (subsequent page navigation keeps `NEW` badges without repeating the toast).
- [ ] Clock skew (`lastVisit` set to `"invalid"` or `"2099-01-01T00:00:00Z"`) produces zero exceptions, zero `"NaN"`/`"Invalid Date"` output, and zero spurious badges.
- [ ] Blocking `localStorage` and `sessionStorage` (`FB-8`) throws zero errors and falls back cleanly.
- [ ] Toast announces via `role="status"` (`aria-live="polite"`) for `6 s` and obeys `data-motion="reduced"`.

**Fallback / a11y notes.** Tier 0 hides `[data-news-badge][hidden]` natively via `[hidden] { display: none !important; }`, keeping layout shift at `0.00`.

**Out of scope.** Home strip markup (`TR-C4`), `toast.js` implementation (`TR-A7`), or remote analytics (`D-23`).

**Handoff.** `TR-A5` wires `initWelcomeBack()` into `core/main.js`.

---

### TR-G6 — Outbound-CTA component (itch/Instagram/TikTok) + click events
- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L1 | **Depends:** B2 | **Closes:** –
- **Status:** done   <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create a unified outbound-CTA Liquid component (itch.io, Instagram, TikTok) carrying standardized `data-*` attributes and emit structured `tr:itch-click` / `tr:outbound` hooks for `TR-I6` analytics.

**Context.** Enables measuring the `+60 %` itch.io outbound click-through goal (`../02-ux-strategy-and-ia.md §9`) via `itch_click` (`../04-technical-architecture.md §11`) without blocking first paint or coupling templates to `gtag.js` (`TR-I6`).

**Do.**
1. Create `_includes/components/outbound-cta.html`:
   - Parameters: `platform` (`itch` | `instagram` | `tiktok` | `all`, normalizing `_data/socials.yml` `id: itchio` → `data-outbound="itch"` to align with `TR-C2`/`TR-C3`/`TR-D3`/`TR-I6`), `url` (optional game `play_url` override), `label` (optional CTA text), `placement` (`hero` | `carousel` | `library` | `game` | `console` | `about` | `footer`), `game_slug` (optional), `variant` (`primary` | `secondary` | `icon`, default `secondary`).
   - Render `<a class="tr-btn tr-btn--{{ variant }} tr-outbound-cta" href="{{ target_url }}" target="_blank" rel="noopener noreferrer" data-outbound="{{ norm_platform }}" data-outbound-placement="{{ placement }}" {% if include.game_slug %}data-game-slug="{{ include.game_slug }}"{% endif %} data-sfx="select">` with U-03 pixel icon (`.tr-icon--itchio`, `.tr-icon--instagram`, `.tr-icon--tiktok`), external arrow cue, and `.tr-sr-only` `common.external_hint` (`"(opens in new tab)"`).
2. Create `assets/css/components/outbound-cta.css` (`@layer components`, register in `_data/assets.yml`) enforcing aligned icon/text spacing and `>= 44×44` px touch hit boxes.
3. Update `_includes/components/footer.html` (`TR-B2`, same L1 lane) to render its social cluster through `{% include components/outbound-cta.html platform="all" placement="footer" variant="icon" %}`.
4. Create `assets/js/ui/outbound.js` (`export function initOutboundTracking()`):
   - Attaches delegated `click` and `auxclick` (`e.button === 1`) listeners on `document` matching `a[data-outbound]`.
   - Reads `{ platform, url, surface: placement, placement, gameSlug, lang: document.documentElement.lang }` (normalizing `itchio` → `itch`).
   - Never calls `e.preventDefault()`; dispatches `document.dispatchEvent(new CustomEvent('tr:outbound', { detail: payload }))`.
   - When `platform === 'itch'` (or hostname ends with `.itch.io`), **also** dispatches `document.dispatchEvent(new CustomEvent('tr:itch-click', { detail: payload }))` and forwards `gtag('event', 'itch_click', { game_slug: payload.gameSlug || undefined, surface: payload.surface, link_url: payload.url, language: payload.lang })` if `typeof window.gtag === 'function'` (or `outbound_click` for Instagram/TikTok).
5. Hook `initOutboundTracking()` in `core/main.js` (`TR-A5`), and keep strings in `toast.*` / `common.external_hint`.

**Files (owns).** `_includes/components/outbound-cta.html`, `assets/css/components/outbound-cta.css`, `assets/js/ui/outbound.js` (create); `_includes/components/footer.html` (integrate), `_data/assets.yml` (append). *Reads:* `_data/socials.yml`, `assets/js/core/sfx.js`, `../04-technical-architecture.md §11`.

**Acceptance.**
- [x] Left-click and middle-click on `[data-outbound]` anchors emit `tr:outbound` `{ platform, url, surface, placement, gameSlug, lang }` without blocking `target="_blank"` navigation.
- [x] Clicking any itch.io CTA (`data-outbound="itch"`) also emits `tr:itch-click` and sends `itch_click` via `window.gtag` when defined (silent no-op when `gtag` is absent/blocked).
- [x] All CTAs work at Tier 0 (plain `<a rel="noopener noreferrer">`), meet `>= 44×44` px tap sizes, announce `(opens in new tab)`, and pass contrast checks across `night`, `dmg`, `day`, and `forced-colors`.

**Fallback / a11y notes.** Standard `<a>` links operate identically without JS; `.tr-sr-only` new-tab cue satisfies screen-reader context expectations.

**Out of scope.** Analytics consent UI or deferred `gtag.js` injection (`TR-I6` owns `_includes/analytics.html` and `core/analytics.js`).

**Handoff.** `TR-I6` subscribes directly to `tr:itch-click` and `tr:outbound` inside `core/analytics.js`; `TR-C2`, `TR-C3`, `TR-D3`, `TR-H3`, `TR-H4` can adopt `components/outbound-cta.html` or attach identical `data-outbound` attributes.

**Handoff note — TR-G6 — Wave 2 Slice 2 (L1) — 2026-12-12**
- Delivered `_includes/components/outbound-cta.html`, `assets/css/components/outbound-cta.css` (registered in `_data/assets.yml`), `assets/js/ui/outbound.js` (wired in `core/main.js`), and integrated into `_includes/components/footer.html` and `_layouts/about.html` (`TR-H3`). Verified left/middle-click unit tests and live Jekyll/Chromium checks.
