# 04 — Technical Architecture

> Owner: Foundation agent (TR-A) and WebGL agent (TR-E). This doc defines the **contracts** that let many agents work in parallel without colliding. Change a contract only with a note in `10-decisions.md`.

## 1. Constraints (from the current project)

- Hosting: **GitHub Pages**, branch deploy, `github-pages` gem (Jekyll 3.x). Only the whitelisted plugins work; **no Node/build runs in CI**. Anything compiled must be built locally and committed.
- Therefore: **plain modern CSS** (custom properties, `@layer`, nesting-free for safety) and **native ES modules**. No Sass, no bundler required for v1.
- Local dev: Docker (`docker compose up`) → `http://localhost:4000`. Node is allowed for *dev tooling only* (image scripts, optional bundle build).
- Bilingual (EN/ES) via `_data/i18n/*.yml`. Keep it.
- The live site must never be left half-redesigned: all work happens on branch `redesign/main`; merge only after Wave 3 sign-off (see `07-agent-playbook.md`).

## 2. Rendering tiers (the fallback strategy)

The page is built **DOM-first**: all content and all controls are real HTML. Canvas/WebGL layers are `aria-hidden` decoration/enhancement that mirror the DOM, never replace it.

| Tier | `data-fx` | Name | What the user gets | Requirements | JS needed |
|---|---|---|---|---|---|
| **0** | `0` | **Baseline** | Full content & navigation. Static art: hero is a pre-rendered image (grid + stars + mascot), CSS-only cartridge list (scroll-snap), CSS theme colours, CSS hover/focus. No animation except opt-in CSS if motion allowed. | Any browser, **no JS**, no WebGL | No |
| **1** | `1` | **Lite** | Tier 0 + settings dialog, themes, boot overlay (CSS), canvas-2D starfield, CSS steam sprite, CSS CRT vignette, WebAudio blips, gamepad/keyboard nav, trophies, mini-game (canvas 2D). | JS enabled | Yes, no WebGL |
| **2** | `2` | **Full** | Tier 1 + three.js hero scene (grid shader, stars, mascot billboard, steam particles), CRT post-process on hero canvas, 3D cartridge carousel, dither background shader on sub-pages, channel-change transition. | WebGL2, ≥ ~4 GB RAM, no Save-Data | Yes (+ lazy FX bundle) |
| **3** | `3` | **Ultra** | Tier 2 + bloom, higher internal resolution (render scale ×2), richer particles. | Tier 2 + fast GPU probe passes | Yes |

### 2.1 Tier selection algorithm (`capabilities.js`)

```
requested = URL ?fx=N  >  localStorage tr.settings.v1.fx  >  'auto'
if requested != 'auto': tier = clamp(requested)             # user choice always wins
else:
  tier = 3
  if !JS: 0                                                  # (implicit)
  if prefers-reduced-motion: reduce → motion='reduced', tier = min(tier, 1)   # 1 = static-friendly effects, no animation
  if navigator.connection.saveData || effectiveType in {'slow-2g','2g'}  → tier = min(tier, 1)
  if !webgl2Supported()                                      → tier = min(tier, 1)
  if deviceMemory && deviceMemory < 4                        → tier = min(tier, 1)
  if hardwareConcurrency && hardwareConcurrency < 4          → tier = min(tier, 2)
  if pointer: coarse (phones)                                → tier = min(tier, 2)
  if document.hidden at load                                 → defer FX until visible
→ governor.js re-evaluates at runtime (see §6)
```

"Reduced motion ⇒ tier ≤ 1" means: static CRT/palette look is kept, nothing moves. The user can still opt into tier 2 manually in Options with Motion on.

### 2.2 Fallback behaviours (must all be tested — see `08-qa-a11y-perf.md`)

| Situation | Behaviour |
|---|---|
| No JS | Tier 0 page; `<noscript>` not needed beyond hiding JS-only controls (`.js-only {display:none}` unless `html.js`). All links work. Theme from CSS `prefers-color-scheme`. |
| JS but no WebGL | Tier 1. FX module never downloaded. |
| WebGL context lost | `webglcontextlost` → destroy scene, set `data-fx="1"`, show static hero image, dispatch `tr:fxfail {reason:'contextlost'}`. Offer "Retry" in Options. |
| Shader compile/link error | Same as above; log once to console with shader name. |
| FX chunk fails to load (offline/CDN) | Same; no uncaught promise rejection. |
| Slow device (governor) | Step down: Tier 3→2 (drop bloom/scale) → Tier 2 lower internal resolution → disable CRT pass → Tier 1. Toast: "Effects lowered for smoother play. Change in Options." |
| Tab hidden / canvas off-screen | Render loop paused (`visibilitychange`, `IntersectionObserver`). |
| Print | `@media print` hides canvases/overlays/HUD; black on white. |
| `forced-colors` | Decoration off; borders kept. |

## 3. Repository layout (target)

```
/
├─ _layouts/        base.html (was default.html), home.html, library.html (was projects.html), game.html (was project.html),
│                   about.html, console.html, 404 uses base.html
├─ _includes/
│   ├─ head.html  head-boot.html (inline pre-paint script)  seo.html
│   ├─ components/   hud-nav.html bottom-tabs.html button-hints.html cartridge.html game-card.html
│   │                badge.html panel.html section-head.html settings-dialog.html toast.html fx-canvas.html footer.html
│   └─ home/         hero.html game-select.html whats-new.html station.html save-files.html player-select.html insert-coin.html
├─ _data/           i18n/{en,es}.yml  games meta in _projects front matter  news.yml  jams.yml  team.yml  socials.yml
│                   nav.yml (new)  assets.yml (css/js load order)  trophies.yml (new)
├─ _projects/       one file per game per language (add `ref:` key)           ← unchanged location
├─ assets/
│   ├─ css/   reset.css tokens.css base.css layout.css
│   │         components/*.css  themes/{night,dmg,day}.css  pages/{home,library,game,about,console,404}.css  fx.css  print.css
│   ├─ js/
│   │   ├─ head-boot.js            (inlined by head-boot.html; <1 KB)
│   │   ├─ core/ main.js settings.js capabilities.js profile.js trophies.js sfx.js i18n-strings.js fx-loader.js
│   │   ├─ ui/   carousel.js gamepad-nav.js library-filter.js lightbox.js nav.js toast.js boot-overlay.js konami.js
│   │   ├─ games/ tamal-catch.js
│   │   └─ fx/   index.js governor.js fallback2d.js
│   │            scenes/ hero.js carousel3d.js bg-dither.js transition.js
│   │            shaders/ grid.glsl.js stars.glsl.js crt.glsl.js dither.glsl.js foil.glsl.js static.glsl.js sprite.glsl.js
│   │            util/ renderer.js lowres-target.js palette.js textures.js
│   ├─ vendor/three/  three.module.min.js  (pinned, see VERSION.md)  [optional later: three.fx.min.js tree-shaken]
│   ├─ fonts/   *.woff2  LICENSES.md
│   ├─ img/     hero/ cartridges/ ui/ covers/ screenshots/ og/ icons/ (all optimised)
│   ├─ video/   station-boot.webm  station-boot.mp4  station-boot-poster.webp
│   └─ audio/   (optional, empty by default)
├─ _source/         .kra .aseprite .psd masters, original large PNG/MP4   ← excluded from Jekyll
├─ tools/           optimize-images.mjs  make-og.mjs  check-links.mjs  (dev tooling; not deployed → add to `exclude`)
├─ docs/redesign/   (this documentation)
├─ style.css main.js   ← legacy; deleted at cutover (TR-I7)
```

`_config.yml` additions (TR-A1): `exclude: [_source/, tools/, node_modules/, package.json, package-lock.json, docs/]`, `plugins: [jekyll-seo-tag?, jekyll-sitemap, jekyll-feed]` *(verify each is available in the pinned `github-pages` version; if not, hand-write)*, `defaults` for `lang` by path.

## 4. Contracts between modules

### 4.1 `<html>` state attributes (set before first paint by `head-boot.js`)

```html
<html lang="en" class="js"? data-theme="night|dmg|day" data-fx="0|1|2|3" data-motion="full|reduced"
      data-sound="on|off" data-text="pixel|readable" data-crt="0..100">
```

CSS must key off these attributes (e.g. `html[data-fx="0"] .fx-canvas{display:none}`, `html[data-motion="reduced"] *{animation:none!important}`), **never** off UA sniffing.

### 4.2 Storage (all `localStorage`, versioned, JSON, try/catch-wrapped — storage may be blocked)

| Key | Shape | Owner |
|---|---|---|
| `tr.settings.v1` | `{theme:'auto'|'night'|'dmg'|'day', fx:'auto'|0|1|2|3, motion:'auto'|'full'|'reduced', sound:bool, volume:0..1, text:'pixel'|'readable', crt:0..100}` | `settings.js` |
| `tr.profile.v1` | `{firstVisit:ISO, lastVisit:ISO, visits:int, trophies:{id:ISO}, hiscores:{tamalCatch:int}, seen:{gameSlug:true}}` | `profile.js` |
| `sessionStorage tr.boot.seen` | `'1'` | `boot-overlay.js` |

`Options → "Reset local data"` clears all `tr.*` keys. Nothing here is sent anywhere.

### 4.3 Events (on `document`, `CustomEvent`)

| Event | `detail` | Fired by → consumed by |
|---|---|---|
| `tr:settings` | full resolved settings | `settings.js` → everything (CSS attrs, shaders, sfx) |
| `tr:fxready` | `{tier, scene}` | `fx/index.js` → analytics, trophies |
| `tr:fxfail` | `{reason}` | `fx/*` → `fx-loader.js` (fallback), toast |
| `tr:select` | `{slug, index, source:'pointer'|'key'|'pad'}` | `carousel.js` → `carousel3d.js`, info panel |
| `tr:navigate` | `{href}` | nav links → `transition.js` |
| `tr:trophy` | `{id}` | `trophies.js` → toast, `sfx.js` |
| `tr:konami` | – | `konami.js` → CSS/FX |

### 4.4 JS module APIs (ES modules, no globals; one `window.TR` debug object only when `?debug=1`)

```js
// core/settings.js
export function get(); export function set(patch); export function subscribe(fn); export function reset();

// core/capabilities.js
export function detect(): { tier, motion, webgl2, saveData, memory, cores, coarse }

// core/fx-loader.js   (entry from main.js; called after window 'load' + requestIdleCallback)
export async function maybeLoadFX(ctx)   // dynamic import('../fx/index.js') only if tier >= 2

// fx/index.js
export async function mount({ root, tier, settings }): Promise<{ destroy(), setTier(n), setTheme(tokens), resize() }>
// fx/scenes/*.js
export function create({ renderer, size, theme, data }): { update(t,dt), resize(w,h), setTheme(tokens), dispose() }

// ui/carousel.js
export function initCarousel(rootEl) // enhances [data-carousel]; emits tr:select; owns keyboard/pad/swipe

// core/sfx.js
export function play(name)  // 'move'|'select'|'back'|'coin'|'error'|'boot' — no-op if sound off or no gesture
```

### 4.5 DOM hooks (data-attributes, so JS and CSS are decoupled from class names)

| Hook | Meaning |
|---|---|
| `[data-carousel]` | list root enhanced by `carousel.js`; children `[data-game-card]` with `data-slug`, `data-cover`, `data-console`, `data-accent` |
| `[data-fx-canvas="hero|bg|transition"]` | where FX scenes mount (container, canvas created by JS) |
| `[data-fx-fallback]` | static element shown when canvas not active (img/CSS) — hidden by JS when FX ready |
| `[data-settings-open]` / `[data-settings-dialog]` | open/dialog for Options |
| `[data-sfx="select"]` | element plays that sfx on activation |
| `[data-trophy="id"]` | element that unlocks the trophy when it becomes visible/clicked |
| `[data-reveal]` | block that animates in when scrolled into view |
| `.js-only` / `.no-js-only` | visibility toggled by `html.js` |

### 4.6 CSS architecture

- Single cascade layer order declared first in `head.html` (inline `<style>`): `@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;`
- Class prefix `tr-` (e.g. `.tr-btn`, `.tr-cart`); BEM-style `__element` / `--modifier`. No ID selectors. No `!important` except in the reduced-motion/print/forced-colors blocks.
- Component files are self-contained: one component = one CSS file + one include. Pages only compose.
- Loaded from `_data/assets.yml` order (so adding a file doesn't touch the layout).
- No inline styles in templates (fixes F-15). Dynamic values go through CSS custom properties (`style="--accent: …"` is allowed on `[data-game-card]` only).

## 5. three.js delivery

- **Version:** pin the latest stable three.js at start of TR-E1 (record in `assets/vendor/three/VERSION.md` with checksum and upgrade policy). Use the ES module build.
- **Loading:** never in the critical path. `main.js` → after `load` + `requestIdleCallback` (timeout 2 s) → `import('/assets/js/fx/index.js')` which statically imports vendored three. Import map not needed (relative paths); if used, declare in `head.html`.
- **Size budget:** FX chunk ≤ **200 KB gzip** (three core ≈ 150–180 KB gz untree-shaken). TR-E9 (optional) produces a tree-shaken bundle with `esbuild` run locally (`tools/build-fx.mjs`, committed output `assets/js/fx/fx.bundle.js`) aiming ≤ **120 KB gz**. Decision D-12.
- **Use only:** `WebGLRenderer`, `Scene`, `OrthographicCamera`/`PerspectiveCamera`, `PlaneGeometry`, `BoxGeometry`, `Points`/`BufferGeometry`, `ShaderMaterial`, `WebGLRenderTarget`, `Texture`/`TextureLoader`, `Clock`. **No** loaders for GLTF/FBX, no physics, no `OrbitControls`, no lights/PBR (all look is hand-written shaders → small, deterministic, theme-able).
- **Renderer config:** `antialias:false`, `alpha:true`, `powerPreference:'low-power'` (Tier 2) / `'high-performance'` (Tier 3), `setPixelRatio(1)` (we manage resolution ourselves), `preserveDrawingBuffer:false`, sRGB output set explicitly. One shared renderer/canvas per page where possible (hero + carousel use the same canvas, different scenes by scroll position) to avoid multiple contexts.
- **Pixel look:** render each scene into a `WebGLRenderTarget` of size `(cssW/--tr-px, cssH/--tr-px)` with `NearestFilter`, then draw a full-screen quad (CRT shader) to the canvas. Tier 3 uses `--tr-px/2`.
- **Textures:** `NearestFilter`, `generateMipmaps=false`, `colorSpace=SRGBColorSpace`; load WebP; free with `dispose()` on destroy.

## 6. Performance governor (`fx/governor.js`)

- Measures frame time (EMA over 60 frames) after a 1-second warm-up and every 5 seconds.
- Thresholds: avg > 22 ms (≈ < 45 fps) for 3 consecutive windows → step down one level; avg < 10 ms for 10 windows and user hasn't been downgraded before → allow step up (max once per session).
- Levels (highest → lowest): `bloom on, scale ×2` → `bloom off, scale ×1` → `scale ×0.75, particles ×0.5` → `CRT pass off` → `FX off (Tier 1)`.
- Dispatches `tr:fxready` / `tr:fxfail` and records the final level in `sessionStorage` to avoid re-probing on every page.
- Honors `?fx=` and user setting **always** (user override disables the governor’s *downgrade* but keeps context-loss safety).

## 7. Shader specifications

All GLSL is in `fx/shaders/*.glsl.js` exporting `{ vert, frag }` template strings, WebGL2 (`#version 300 es`), `precision mediump float` unless noted. Colour uniforms come from the theme (`palette.js` reads CSS custom properties → `vec3` linear).

| Shader | Purpose | Key uniforms | Cost note |
|---|---|---|---|
| `grid.glsl.js` | Infinite perspective grid floor without geometry: line mask from `fract`/`fwidth` on world-plane UVs, fades to the horizon, scrolls toward the camera; horizon glow | `uTime`, `uSpeed`(scroll-linked), `uLineColor`, `uGlowColor`, `uHorizon` | full-screen quad, ALU only |
| `stars.glsl.js` | `Points` starfield; size & stepped twinkle (`floor(time*4)`), parallax by pointer | `uTime`, `uPointer`, `uColor`, `uCount≈300–600` | trivial |
| `sprite.glsl.js` | Billboard quads for mascot and steam with alpha + optional rim light (bright edge from alpha gradient) | `uMap`, `uRim`, `uTime` | trivial |
| `crt.glsl.js` | Post pass: barrel distortion, aperture-grille mask, scanlines, chromatic aberration, vignette, film noise, ±2 % flicker, phosphor glow-lite. **Applied to canvases only.** | `uCurve .03`, `uScan .25`, `uMask .15`, `uAberr .0015`, `uNoise .04`, `uVignette .35`, `uFlicker .02`, `uStrength` (Options slider 0–1, scales all) | 1 texture fetch ×3 |
| `dither.glsl.js` | Sub-page background: animated low-frequency noise/plasma quantised through a **4×4 Bayer ordered dither** into 4–6 palette colours (night: void→panel→line→grid; DMG: 4 greens) | `uTime`, `uPalette[6]`, `uLevels`, `uScroll` | ALU only, run at 1/4 res |
| `foil.glsl.js` | Holographic foil on featured cartridges: view-angle dependent hue band on the label | `uTilt`(pointer), `uMap`, `uFoilColor` | trivial |
| `static.glsl.js` | Channel-change/transition: noise + horizontal tear + brightness pulse, `uProgress 0→1` | `uProgress` | trivial |
| `bloom` (Tier 3) | Two-pass downsample + blur + add, threshold on bright pixels | `uThreshold`, `uIntensity` | extra RTs → Tier 3 only |

Shader rules: no dynamic loops with unbounded iterations; no `discard` in hot paths; no texture reads in loops; precision `mediump` except UV math; all constants documented; compile errors must surface the shader name. Provide a `?debug=fx` overlay (FPS, tier, internal resolution, draw calls) built into `fx/index.js`.

## 8. Scenes

### 8.1 Hero scene (`scenes/hero.js`)
Orthographic camera, layers back→front: sky gradient quad → `stars` points → `grid` floor (horizon at 55 % height) → mascot billboard (painted texture, 2 art-px stepped bob) → steam sprites (6–10, rise + wobble, recycle) → foreground vignette. Pointer parallax ±3 art px per layer (disabled in reduced motion). Scroll linked: `uSpeed` ramps with scroll velocity; mascot scales down 15 % as the hero leaves viewport. Fallback `[data-fx-fallback]` image = pre-render of this scene (TR-F5).

### 8.2 Carousel scene (`scenes/carousel3d.js`)
Perspective camera, cartridges as `BoxGeometry` slabs (label front texture = cover; shell colour per console; thickness ≈ 0.12×width), arranged on a shallow arc; selected one scales ×1.25 and faces camera, others rotate ±25° and recede; spring-damped (critically damped, fixed 60 Hz step, no overshoot in reduced motion). Pointer hover tilts card toward pointer (foil on `featured`). Reads state from DOM via `tr:select`, writes selection back by calling the DOM carousel API (`carousel.select(i)`). Texture atlas of covers (≤ 2048², built at runtime from the already-loaded `<img>` elements via canvas to avoid new requests).

### 8.3 Background scene (`scenes/bg-dither.js`)
Full-screen quad with `dither.glsl.js` behind content on Library/Game/About; 1/4 CSS resolution; paused when tab hidden; static PNG pattern fallback (TR-F5).

### 8.4 Transition (`scenes/transition.js`)
Optional overlay canvas on internal link navigation: 120 ms in → `location.assign` → (next page) boot-free 120 ms out via `sessionStorage` flag. Where the **View Transitions API** (`@view-transition { navigation: auto }`) is supported, prefer CSS-only `::view-transition-*` animations and skip the canvas.

## 9. Performance budgets

| Budget | Tier 0/1 path | Tier 2/3 path |
|---|---|---|
| HTML (home, gz) | ≤ 20 KB | same |
| Critical CSS+fonts (gz) | ≤ 90 KB total (CSS ≤ 25 KB gz; fonts ≤ 60 KB: Jersey + Atkinson regular subset) | same |
| Hero image (LCP) | ≤ 80 KB WebP, `fetchpriority=high`, preloaded | same |
| JS core (gz) | ≤ 25 KB | ≤ 25 KB |
| FX chunk (gz) | not loaded | ≤ 200 KB (target 120 KB) |
| **Total first load, home, mobile, Tier 0/1** | **≤ 250 KB** (excluding below-the-fold lazy images) | ≤ 500 KB incl. FX, loaded after `load` |
| LCP / CLS / INP (mobile, p75) | ≤ 2.0 s / ≤ 0.05 / ≤ 150 ms | LCP unchanged (FX never blocks) |
| Frame time | – | ≤ 16.7 ms on integrated GPU @ 1080p; governor protects |
| Images | `loading=lazy` below fold, explicit `width/height`, WebP/AVIF | same |
| Third-party requests | 0 on first paint (analytics deferred; fonts self-hosted) | same |

## 10. Accessibility architecture

- Landmarks: `header` (HUD), `nav`, `main#main`, `footer`; skip link first.
- Canvases: `aria-hidden="true"`, `role="presentation"`, `tabindex="-1"`, `pointer-events:none` (except carousel layer which only forwards pointer to DOM items).
- Carousel: `role="region" aria-roledescription="carousel"` + list semantics; selected item `aria-current="true"`; info panel `aria-live="polite"`.
- Options dialog: native `<dialog>` + `showModal()`; focus trap & return focus; all controls labelled; works with no JS as a `<details>` fallback (hidden).
- Motion and sound controls reachable within 2 Tab stops of page start.
- Colour is never the only signal; focus visible everywhere; target size ≥ 24×24 CSS px (≥ 44 on touch).

## 11. Analytics & privacy hooks

- Keep GA4 (decision D-09), but load it **after consent or idle**, never before first paint; add events: `itch_click`, `fx_tier`, `theme_change`, `trophy`, `game_select`. Region/consent handling decided by owner; implementation in TR-I6.
- No third-party fonts/CDNs. Local storage keys documented in Options → "What's stored".

## 12. Testing hooks

| URL param | Effect |
|---|---|
| `?fx=0|1|2|3` | force tier (persisted for session) |
| `?theme=night|dmg|day` | force theme |
| `?motion=reduced` | force reduced motion |
| `?debug=fx` | show FX overlay + `window.TR` |
| `?boot=1` | force boot overlay |
| `?lang` not used (path-based) | – |
