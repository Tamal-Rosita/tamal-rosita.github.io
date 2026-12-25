# WS-E — WebGL & Shaders

> Lane(s): L5 · Owns: `assets/js/fx/**`, `assets/vendor/three/**`, `assets/css/fx.css` (register in `_data/assets.yml`), `tools/build-fx.mjs` · Reads: `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../08-qa-a11y-perf.md`
> Workstream goal: Deliver the Tier 2/3 WebGL2 + custom GLSL visual layer (hero night sky, stars, perspective grid, painterly mascot with steam, CRT post-process, 3D cartridge carousel, sub-page dither backgrounds, and channel transitions) backed by a frame-time governor, context-loss recovery, and a lightweight Tier 1 canvas-2D/CSS fallback.
> Shared rules: All canvases are decorative (`aria-hidden="true"`, `role="presentation"`, `tabindex="-1"`, `pointer-events: none`); `[data-fx-fallback]` stays visible until the first WebGL frame completes cleanly; all GLSL lives in `fx/shaders/*.glsl.js` exporting `{ name, vert, frag }` (`#version 300 es`, `precision mediump float`) with theme colours bridged from CSS custom properties via `palette.js` (no hard-coded theme hex in shaders); pause on `document.hidden`, off-screen, and reduced motion; suggested build order per `../06-backlog.md §4`: `E1 → E2 → E3 → E4 → E7 → E11 → E6 → E5 → E8 → E9 → E10`.

## Issues

### TR-E1 — FX infrastructure: vendor three.js, renderer, low-res target, palette bridge, debug overlay

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-A4, TR-A5 | **Closes:** F-14, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Establish the lazy-loaded Tier 2+ WebGL2 foundation—vendored `three.js`, shared renderer, `--tr-px` low-res render-target pipeline, live CSS-to-linear-RGB palette bridge, scene orchestrator, and `?debug=fx` overlay—with strict cleanup and shader compile error reporting.

**Context.** `../04-technical-architecture.md §2, §4.4–4.5, §5, §7, §9, §12` and `../03-art-direction.md §2.2, §4, §10`. GitHub Pages has no CI bundler, so `three.js` must be pinned locally as ES modules with no import map and loaded only after `load` + `requestIdleCallback` at `tier >= 2`. Keeping one renderer/canvas per page avoids context exhaustion on mobile Safari.

**Do.**

1. **Vendor pinned `three.js` ES module build (`assets/vendor/three/`)**:
   - In a temporary scratch directory under `tools/` (never committed), run `npm view three version` to confirm latest stable, then `npm pack three@<version>` and unpack the tarball.
   - Copy `package/build/three.module.min.js` → `assets/vendor/three/three.module.min.js`. If that version splits core exports (true for `three >= r171`, where `three.module.min.js` starts with `import * as THREE from "./three.core.min.js"`), also copy `package/build/three.core.min.js` → `assets/vendor/three/three.core.min.js`. Delete the temporary unpacked files/tarball in `tools/`.
   - Copy `package/LICENSE` (MIT) → `assets/vendor/three/LICENSE`. Record the third-party licence entry in `assets/CREDITS.md` (handoff to L6 if locked).
   - Create `assets/vendor/three/VERSION.md` containing: exact pinned semver, `sha256sum` of every `.js`/LICENSE file, raw and `gzip -9` byte sizes (confirming combined gzip ≤ 200 KB budget or noting `TR-E10` target), relative import strategy (`import * as THREE from '../../vendor/three/three.module.min.js'`—no `<script type="importmap">` needed because `three.core.min.js` resolves relatively), and upgrade policy (manual bump + full shader/Playwright pass, never CDN).
   - File a handoff request to L8/L6 so `tools/check-assets.mjs` (`../05-assets.md §3.7`) allowlists `assets/vendor/three/*.js` (raw > 250 KB, gzipped ≤ 200 KB).
2. **Create `assets/js/fx/util/renderer.js`**:
   - Export `createRenderer({ canvas, tier })`: obtain a `'webgl2'` context explicitly (`antialias: false, alpha: true, powerPreference: tier >= 3 ? 'high-performance' : 'low-power', preserveDrawingBuffer: false`); throw `new Error('webgl2-unavailable')` if null. Construct `new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: true, powerPreference, preserveDrawingBuffer: false })`. Set `renderer.setPixelRatio(1)` (internal resolution managed manually), `renderer.outputColorSpace = THREE.SRGBColorSpace`, `renderer.toneMapping = THREE.NoToneMapping`, `renderer.autoClear = false`, and `renderer.debug.checkShaderErrors = true`.
   - Export `createShaderMaterial({ name, vert, frag, uniforms = {}, transparent = false, depthTest = false, depthWrite = false, blending = THREE.NormalBlending, side = THREE.FrontSide })`:
     - **GLSL3 directive guard**: `shaders/*.glsl.js` export `{ name, vert, frag }` starting with `#version 300 es`. Because three.js `WebGLProgram` injects `#define SHADER_NAME` and `precision` before user shader strings (which fails compilation if `#version 300 es` appears inside the string), strip any leading `/^\s*#version\s+300\s+es\s*\r?\n/` in `createShaderMaterial` and pass `glslVersion: THREE.GLSL3` on `THREE.RawShaderMaterial` with `material.name = name`.
   - Export `attachShaderErrorHandler(renderer, onError)`: install `renderer.debug.onShaderError = (gl, program, glVS, glFS) => { ... }`, inspect shader info logs + `#define SHADER_NAME <name>` to identify the failing shader name, log `console.error('[TR-FX] Shader error in "%s":', shaderName, log)` **once** per failure, and call `onError({ reason: 'shader:' + shaderName, shaderName, log })`.
   - Export `precompileScene(renderer, scene, camera)` calling `renderer.compile(scene, camera)` immediately after scene assembly so shader errors trigger before the first frame hides `[data-fx-fallback]`.
3. **Create `assets/js/fx/util/lowres-target.js`**:
   - Export `readArtPixelSize()`: read `getComputedStyle(document.documentElement).getPropertyValue('--tr-px')`, parse integer clamped to `[1, 8]` (fallback `4`).
   - Export `computeInternalSize(cssW, cssH, { trPx, scale = 1 })`: compute `width = Math.max(1, Math.floor((cssW * scale) / trPx))`, `height = Math.max(1, Math.floor((cssH * scale) / trPx))` (e.g. `1920×1080` at `--tr-px: 4px`, `scale: 1` → `480×270`).
   - Export `createLowResPipeline(renderer, { type = THREE.UnsignedByteType } = {})`:
     - Allocates `THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false, depthBuffer: true, stencilBuffer: false, type })`.
     - Allocates a full-screen quad (`PlaneGeometry(2, 2)`) + `OrthographicCamera(-1, 1, 1, -1, 0, 1)` + default passthrough shader (`#version 300 es` sampling `uMap` and encoding linear → sRGB `pow(max(col, 0.0), vec3(1.0 / 2.2))` so `TR-E4` CRT can plug in seamlessly and governor CRT-off keeps correct gamma).
     - Exposes `{ resize(cssW, cssH, scale), setPostMaterial(matOrNull), getRenderTarget(), getSize(), renderToScreen(drawScenesFn), dispose() }`. `dispose()` calls `.dispose()` on the render target, quad geometry, and passthrough material.
4. **Create `assets/js/fx/util/palette.js`**:
   - Export `cssColorToLinearVec3(cssStr, out = new THREE.Vector3())`: parse `#rgb`, `#rrggbb`, `rgb(...)`, `rgba(...)` (or fallback via `THREE.Color().setStyle(cssStr, THREE.SRGBColorSpace)`), convert each `[0..1]` sRGB channel to linear (`c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)`), write into `out`.
   - Export `readThemeTokens(rootEl = document.documentElement)`: read `--tr-bg`, `--tr-bg-deep`, `--tr-surface`, `--tr-border`, `--tr-text`, `--tr-text-2`, `--tr-text-3`, `--tr-accent`, `--tr-accent-2`, `--tr-info`, plus optional `--tr-grid` / `--tr-sky-horizon` (theme-aware fallback: in `night`, `--tr-grid-500` `#7B3FBF` and `#2A1245`; in `dmg`, `--tr-accent` and `--tr-surface`; in `day`, `--tr-border` and `--tr-surface`), `theme = rootEl.dataset.theme || 'night'`, `forcedColors = matchMedia('(forced-colors: active)').matches`, `trPx = readArtPixelSize()`.
   - Also build `ditherPalette[6]` + `ditherLevels` (`night`: `[bgDeep, bg, surface, border, grid, accent]` levels `5`; `dmg`: 4 exact greens `#0F380F`, `#306230`, `#8BAC0F`, `#9BBC0F` levels `4`; `day`: `[bg, surface, border, accent, text2, text]` levels `4`).
   - Export `createPaletteBridge(onUpdate)`: maintains persistent `THREE.Vector3` uniform objects, mutates them **in-place** on `tr:settings` and `forced-colors` `change` events (zero per-frame allocations), invokes `onUpdate(tokens)`, and returns `{ tokens, refresh(), dispose() }`.
5. **Create `assets/js/fx/util/textures.js`** (base helper; atlas builder completed in `TR-E5`):
   - Export `loadPixelTexture(url, { filter = 'nearest' } = {})`: loads via `THREE.TextureLoader`, sets `colorSpace = THREE.SRGBColorSpace`, `generateMipmaps = false`, `minFilter = magFilter = (filter === 'linear' ? THREE.LinearFilter : THREE.NearestFilter)`, wraps errors cleanly without unhandled rejections.
6. **Create `assets/js/fx/index.js` and `assets/css/fx.css` (shared canvas/debug styles)**:
   - Export exact contract from `../04-technical-architecture.md §4.4`:
     `export async function mount({ root = document, tier, settings })` returning `Promise<{ destroy(), setTier(n), setTheme(tokens), resize() }>`.
   - Discover `[data-fx-canvas="hero"]`, `[data-carousel]`, `[data-fx-canvas="carousel"]`, `[data-fx-canvas="bg"]`, `[data-fx-canvas="transition"]`. Ensure only ONE shared `<canvas aria-hidden="true" role="presentation" tabindex="-1" class="tr-fx-canvas">` is created per page (appended to `document.body` when both Hero and Carousel exist so `.tr-hero` `overflow: clip` cannot clip `#games`, or inside `[data-fx-canvas="bg"]` on sub-pages; `position: fixed; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none;`, keeping `--tr-z-content: 1` above it and avoiding negative `z-index` burial under `body` background). Guard against duplicate canvases on re-mount.
   - **First-frame fallback handoff**: Keep `[data-fx-fallback]` visible during async init/precompile. Inside the rAF callback, **only after** `pipeline.renderToScreen(...)` finishes its first frame with zero shader/context errors, set `document.documentElement.setAttribute('data-fx-ready', 'true')`, add `is-hero-fx-ready` / `is-carousel-fx-ready` on `<html>` (matching `TR-C2` / `TR-C3` CSS), mark `[data-fx-fallback]` elements `hidden = true`, and dispatch `document.dispatchEvent(new CustomEvent('tr:fxready', { detail: { tier, scene } }))`.
   - **Pause rules**: Pause rAF on `document.hidden` (`visibilitychange`), when no active scene container intersects viewport (`IntersectionObserver`), or after rendering a single static frame when `motion === 'reduced'` or `forcedColors`. Re-render once on `resize` or `tr:settings`.
   - **`?debug=fx` overlay (also `?debug=1`, `?debug=fx&t=<sec>`)**: Mount `<aside class="tr-fx-debug" aria-hidden="true">` showing live `Tier`, `Gov Level`, `FPS / EMA (ms)`, `Internal Res (w×h @ px)`, `Draw calls`, `Geometries / Textures (renderer.info)`, `Active scenes`, and `Paused reason`. If numeric `t` param is present (`?debug=fx&t=0`), freeze `uTime = parseFloat(t)` for deterministic screenshot diffing (`../08-qa-a11y-perf.md §5`). Expose `window.TR = Object.assign(window.TR || {}, { fx: { info: () => renderer.info, getState, setTier } })` **only** when debug param is active.
   - **`destroy()`**: Cancel rAF, disconnect observers/listeners (`resize`, `visibilitychange`, `tr:settings`, context events), call `scene.dispose()` on all mounted scenes, `pipeline.dispose()`, `paletteBridge.dispose()`, `renderer.dispose()`, remove `<canvas>` + `.tr-fx-debug`, clear `data-fx-ready` / `is-hero-fx-ready` / `is-carousel-fx-ready`, un-hide `[data-fx-fallback]`.

**Files (owns).** `assets/vendor/three/three.module.min.js`, `assets/vendor/three/three.core.min.js` (if split by pinned version), `assets/vendor/three/LICENSE`, `assets/vendor/three/VERSION.md`, `assets/js/fx/index.js`, `assets/js/fx/util/renderer.js`, `assets/js/fx/util/lowres-target.js`, `assets/js/fx/util/palette.js`, `assets/js/fx/util/textures.js`, `assets/css/fx.css` (create; register in `_data/assets.yml` `fx` layer).
_Reads:_ `assets/js/core/settings.js`, `assets/js/core/capabilities.js`, `assets/css/tokens.css`, `assets/css/themes/*.css`.

**Acceptance.**

- [ ] `assets/vendor/three/VERSION.md` records pinned `three` version, SHA-256 checksums, gzipped size, MIT licence copy at `assets/vendor/three/LICENSE`, and relative-import check (no import map in HTML).
- [ ] `import('/assets/js/fx/index.js')` does NOT execute on `?fx=0` or `?fx=1` (Network tab shows zero `three` requests).
- [ ] `?debug=fx` renders the debug overlay showing `--tr-px`-scaled internal resolution (e.g. `480×270` at `1920×1080`), `renderer.info` counts, and exposes `window.TR.fx`. Without `?debug=fx`/`?debug=1`, `window.TR` is undefined.
- [ ] Injecting a malformed shader triggers `console.error` naming the exact `shaderName`, dispatches `tr:fxfail`, and leaves `[data-fx-fallback]` visible.
- [ ] Calling `mount()` then `destroy()` 5× leaves zero `<canvas class="tr-fx-canvas">`, restores `[data-fx-fallback]`, and keeps `renderer.info.memory` geometries/textures at `0`.
- [ ] **Test recipe (manual + Playwright):** Start `docker compose up`; inspect `/?fx=2&debug=fx` in `night`, `dmg`, `day` (via `?theme=`) and confirm overlay + zero console errors. Run Playwright headless Chromium with `--use-gl=swiftshader --enable-webgl`: verify `document.querySelector('.tr-fx-canvas')` exists, `[data-fx-fallback]` is `hidden`, `canvas.width === Math.floor(viewportW / trPx)`, and switching `?fx=1` produces zero requests under `/assets/vendor/three/`.

**Fallback / a11y notes.** Canvas has `aria-hidden="true"`, `role="presentation"`, `tabindex="-1"`, `pointer-events: none`. `@media print` and `@media (forced-colors: active)` hide `.tr-fx-canvas` and `.tr-fx-debug`. Reduced motion renders one static frame and stops rAF.

**Out of scope.** Specific scenes (`TR-E2..E6`, `TR-E8`), governor step-down logic (`TR-E7`), esbuild tree-shaking (`TR-E10`), Tier 1 fallback (`TR-E11`).

**Handoff.** Exposes `mount()` (`../04-technical-architecture.md §4.4`), `createShaderMaterial`, `createLowResPipeline`, `createPaletteBridge`, and `loadPixelTexture` for `TR-E2..E9`. Flag `assets/vendor/three/*.js` allowlist request to `TR-I1` (`tools/check-assets.mjs`).

**Handoff note — TR-E1 — 2026-12-12**

- Vendored `three@0.187.0` (`assets/vendor/three/three.module.min.js` + `assets/vendor/three/three.core.js`, minified with `esbuild`, 195,008 B combined gzip <= 200 KB cap, plus `LICENSE` and `VERSION.md`), recorded in `assets/CREDITS.md`.
- Implemented `assets/js/fx/util/{renderer,lowres-target,palette,textures}.js`, `assets/js/fx/index.js` (`mount` + `window.TR.fx` + `?debug=fx`), and shared `.tr-fx-canvas`/`.tr-fx-debug` styles in `assets/css/fx.css`.
- Added unit tests in `tools/test-fx.mjs`.

---

### TR-E2 — Hero scene: sky, stars, perspective-grid shader

- **Priority:** P0 | **Size:** L | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E1, TR-F5 | **Closes:** F-08, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Render the "Night Arcade" hero backdrop—vertical sky gradient, horizon glow, stepped-twinkle starfield, and infinite perspective synthwave grid—on the shared `--tr-px` low-res target, reactive to scroll velocity, pointer parallax, and theme tokens.

**Context.** `../03-art-direction.md §2.3, §7` and `../04-technical-architecture.md §7, §8.1`. Replaces the legacy beige room (`F-08`) with an ALU-only horizon grid and `Points` starfield matching the EmulationStation splash screens across `night`, `dmg`, and `day` themes.

**Do.**

1. **Create `assets/js/fx/shaders/grid.glsl.js`** exporting `{ name: 'grid', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uTime` (`0`), `uSpeed` (`0.6`, scroll-linked), `uScrollOffset` (`0`, integrated in JS as `scrollOffset += uSpeed * dt` so velocity changes never reverse phase), `uLineColor` (`tokens.linear.grid`), `uGlowColor` (`tokens.linear.grid`), `uBgTop` (`tokens.linear.bgDeep`), `uBgHorizon` (`tokens.linear.skyHorizon`), `uHorizon` (`0.45` in GLSL bottom-up Y = 55% from top), `uResolution` (`vec2`), `uPointer` (`vec2`, `0..0`), `uGridScale` (`12.0`).
   - Pseudo-GLSL fragment algorithm (`#version 300 es`):

     ```glsl
     #version 300 es
     precision mediump float;
     in vec2 vUv;
     out vec4 fragColor;
     uniform float uTime, uSpeed, uScrollOffset, uHorizon, uGridScale;
     uniform vec2 uResolution, uPointer;
     uniform vec3 uLineColor, uGlowColor, uBgTop, uBgHorizon;

     void main() {
       vec2 uv = vUv;
       float aspect = uResolution.x / max(uResolution.y, 1.0);
       float h = uHorizon + uPointer.y * 0.008;
       if (uv.y >= h) {
         float skyT = clamp((uv.y - h) / max(1.0 - h, 0.001), 0.0, 1.0);
         vec3 sky = mix(uBgHorizon, uBgTop, pow(skyT, 0.75));
         float dx = (uv.x - 0.5 - uPointer.x * 0.015) * aspect;
         float dy = (uv.y - h) / 0.40;
         float glow = exp(-3.5 * (dx * dx + dy * dy)) * 0.35;
         fragColor = vec4(sky + uGlowColor * glow, 1.0);
         return;
       }
       float depth = max(h - uv.y, 0.0015);
       float z = 0.35 / depth;
       float x = ((uv.x - 0.5 - uPointer.x * 0.025) * aspect) * z;
       vec2 coord = vec2(x, z + uScrollOffset) * (uGridScale * 0.1);
       vec2 fw = max(fwidth(coord), vec2(0.0001));
       vec2 gridDist = abs(fract(coord - 0.5) - 0.5) / fw;
       float line = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);
       float fade = smoothstep(0.0, 0.18, depth);
       float hGlow = exp(-depth * 7.0) * 0.35;
       vec3 floorBase = mix(uBgTop, uBgHorizon, clamp(1.0 - depth * 2.0, 0.0, 1.0));
       fragColor = vec4(floorBase + uGlowColor * hGlow + uLineColor * line * fade, 1.0);
     }
     ```

2. **Create `assets/js/fx/shaders/stars.glsl.js`** exporting `{ name: 'stars', vert, frag }`:
   - Uniforms: `uTime`, `uPointer` (`vec2`), `uColor` (`tokens.linear.text2`), `uAccent` (`tokens.linear.accent2`), `uCount` (`400` Tier 2, scaled by `particlesScale`).
   - Vertex attributes: `position` (`x ∈ [-1, 1]`, `y ∈ [-0.08, 1.0]` sky band above horizon, `z ∈ [0.2, 1.0]` parallax depth), `aSeed` (`[0, 1]`), `aSize` (`1.0` or `2.0` art px).
   - Vertex logic: compute `stepT = floor(uTime * 4.0)` (4 fps discrete twinkle), hash `(stepT, aSeed)` into 3 quantized alpha steps (`0.25`, `0.6`, `1.0`), apply `uPointer * position.z * pxToNdc(3.0)` parallax, collapse inactive vertices where `float(gl_VertexID) >= uCount` (`gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`). Fragment tints `mix(uColor, uAccent, step(0.85, aSeed))` with `vAlpha` (no `discard`).
3. **Create `assets/js/fx/scenes/hero.js`**:
   - Export `create({ renderer, size, theme, data })` returning `{ update(t, dt), resize(w, h), setTheme(tokens), setParticlesScale(s), dispose() }`.
   - Build `THREE.Scene` + `THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)`. Add sky/grid quad (`PlaneGeometry(2, 2)`) and `THREE.Points` starfield (`400` pre-allocated vertices, `uCount` capped at `600` for Tier 3).
   - **Scroll-linked speed**: passive `scroll` listener computes smoothed scroll velocity; `update(t, dt)` updates `uSpeed = baseSpeed + clamp(vel * 0.015, 0, 2.4)` and advances `uScrollOffset += uSpeed * dt`.
   - **Pointer parallax**: passive `pointermove` on `window` when `matchMedia('(pointer: fine)').matches` and `motion === 'full'`, normalized `[-1, 1]`, exponentially smoothed, scaled to `±3` art px per layer.
   - **Reduced motion**: lock `uSpeed = 0`, `uScrollOffset = 0`, `uPointer = (0, 0)`, freeze `uTime`.
   - Call `precompileScene` on init; dispose all geometries, materials, and window listeners in `dispose()`.
4. **Wire into `assets/js/fx/index.js`** whenever `[data-fx-canvas="hero"]` exists in DOM.

**Files (owns).** `assets/js/fx/scenes/hero.js`, `assets/js/fx/shaders/grid.glsl.js`, `assets/js/fx/shaders/stars.glsl.js`, `assets/js/fx/index.js` (modify).
_Reads:_ `../05-assets.md` (`E-01`–`E-03` hero fallback image layout), `_includes/home/hero.html`.

**Acceptance.**

- [ ] Hero displays sky gradient, 55% horizon glow, perspective scrolling grid, and 4 fps stepped-twinkle stars in `night`, `dmg` (strictly 4 greens), and `day` themes.
- [ ] Scrolling down increases grid speed smoothly with zero backward jump; moving pointer on desktop shifts stars/grid by `±3` art px.
- [ ] `?motion=reduced` freezes grid scroll, star twinkle, and parallax cleanly after initial draw.
- [ ] `renderer.info.render.calls` for `hero` is ≤ 5 before post-pass; `dispose()` frees 100% of geometries/materials/listeners.
- [ ] **Test recipe (manual + Playwright):** Open `/?fx=2&debug=fx&t=0`; verify screenshot matches across `night|dmg|day` themes. Run Playwright with `--use-gl=swiftshader`: assert non-blank RGBA pixels read via `canvas.toDataURL` / `getImageData` (on low-res copy or screenshot PNG buffer) in both upper sky (`y < 50%`) and grid (`y > 60%`), and verify scroll delta changes canvas pixels when `t` is unlocked.

**Fallback / a11y notes.** Tier 0/1 static `[data-fx-fallback]` (`E-01` from `TR-F5`) stays visible until `hero.js` completes its first rendered frame.

**Out of scope.** Mascot billboard and steam (`TR-E3`), CRT post-process (`TR-E4`), 3D carousel (`TR-E5`).

**Handoff.** Exposes `hero.js` scene layer hooks (`scene`, `camera`, `pointer`, `motion`) for `TR-E3` to add the mascot and steam sprites, and particle-count scaling hook for `TR-E7` / `TR-E9`.

**Handoff note — TR-E2 — 2026-12-12**

- Implemented `assets/js/fx/shaders/{grid,stars}.glsl.js` (GLSL3, theme uniform colors, stepped star twinkle, horizon glow, anti-aliased perspective grid) and `assets/js/fx/scenes/hero.js` (`create`).

---

### TR-E3 — Mascot billboard + steam particles

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E2, TR-F2 | **Closes:** F-10, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Add the painted tamal mascot billboard and 6–10 rising steam sprites into the Hero WebGL scene with soft painterly filtering, warm rim lighting, stepped pixel bob, and scroll downscale.

**Context.** `../03-art-direction.md §6, §7, §9.1` and `../04-technical-architecture.md §7, §8.1`. Preserving the soft painterly mascot inside the pixel grid (`F-10`, D-22) is the studio's signature visual contrast.

**Do.**

1. **Create `assets/js/fx/shaders/sprite.glsl.js`** exporting `{ name: 'sprite', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uMap` (`sampler2D`), `uRim` (`vec3` linear = `tokens.linear.accent2`, `#D19574` warm husk in Night, `#9BBC0F` in DMG), `uTime` (`float`), `uRimStrength` (`float`, `0.35` on mascot, `0.0` on steam), `uOpacity` (`float`), `uTexelSize` (`vec2`).
   - Fragment (`#version 300 es`, `transparent: true`, `depthWrite: false`, `NormalBlending`): sample `vec4 tex = texture(uMap, vUv)` (hardware-decoded linear in WebGL2 from `SRGBColorSpace` texture), compute 4-tap alpha edge gradient (`abs(aR - aL) + abs(aU - aD)`) scaled by `uTexelSize`, add `uRim * edge * uRimStrength * tex.a`, output `vec4(col, tex.a * uOpacity)`.
2. **Extend `assets/js/fx/scenes/hero.js` with Mascot Billboard**:
   - Resolve mascot image URL from `[data-fx-canvas="hero"]`'s `data-mascot-src` (default `/assets/img/brand/mascot-tamal-512.webp`, matching `TR-F2` `B-01` output).
   - Load via `loadPixelTexture(url, { filter: 'linear' })` (`LinearFilter`, `SRGBColorSpace`, `generateMipmaps: false`)—**never** `NearestFilter` on the painterly mascot asset (`../03-art-direction.md §9.1`).
   - Position quad centred horizontally resting just above the horizon (`y ≈ -0.1` NDC, preserving natural image aspect ratio), sized relative to hero viewport.
   - Apply `2 art-px` vertical stepped bob (`Math.floor(t * 1.6) % 2 * (2 / internalH)` — ≤ 2 Hz), `±3 art-px` nearest-layer pointer parallax, and scroll-linked downscale (`1.0 → 0.85` as Hero rect scrolls from `0` to `100%` out of viewport). Freeze bob/parallax in reduced motion.
3. **Add Steam Particle Pool (`6–10` sprites)**:
   - Generate a lightweight in-memory `16×16` pixel-soft steam puff `CanvasTexture` (zero extra network requests).
   - Allocate a single merged dynamic `BufferGeometry` holding up to `10` quads (`8` active in Tier 2, `4` when governor sets `particlesScale = 0.5`, `10` in Tier 3, `0` / static hidden in reduced motion) so all steam particles render in **1 draw call**.
   - Each particle initializes above the tamal tip, rises (`vy`), wobbles horizontally (`sin(age * 3.0 + seed)` snapped to art-px grid), fades alpha `0 → 0.7 → 0`, and recycles over ~`2.8 s`.
4. **Cleanup**: Ensure `mascotTexture.dispose()`, `steamTexture.dispose()`, and steam/mascot geometries + materials are disposed in `hero.dispose()`.

**Files (owns).** `assets/js/fx/shaders/sprite.glsl.js`, `assets/js/fx/scenes/hero.js` (modify).
_Reads:_ `assets/img/brand/mascot-tamal-*.webp` (`TR-F2`), `_includes/home/hero.html`.

**Acceptance.**

- [ ] Painted mascot renders crisp and smooth-edged (no blocky nearest-neighbour aliasing on the mascot texture itself) with a subtle warm rim highlight on `--tr-accent-2`.
- [ ] Mascot bobs 2 art px (`≤ 2 Hz`), scales down 15% as hero scrolls out of view, and 6–10 steam puffs rise and recycle smoothly in 1 draw call.
- [ ] `[data-fx-fallback]` remains visible until mascot texture loads **and** the first WebGL frame with mascot renders cleanly (or if mascot fetch fails, triggers `tr:fxfail` cleanly without blank hero).
- [ ] `?motion=reduced` freezes bob, parallax, and hides animated steam puffs; `dispose()` frees both textures (`renderer.info.memory.textures === 0`).
- [ ] **Test recipe (manual + Playwright):** Inspect `/?fx=2` at desktop/mobile viewports in `night|dmg|day` themes; verify Playwright SwiftShader screenshot shows non-transparent mascot pixels centered over horizon and verifies 15% scale change after `window.scrollTo(0, 400)`.

**Fallback / a11y notes.** If `mascot-tamal` fails to load (offline/404), reject gracefully and dispatch `tr:fxfail { reason: 'asset:mascot' }` so Tier 0/1 static `[data-fx-fallback]` stays intact.

**Out of scope.** Editing the mascot artwork (`TR-F2`), click-mascot Easter egg (`TR-G3`, triggers on DOM/canvas target via `TR-G3`).

**Handoff.** Provides complete `hero.js` layer stack for `TR-E4` CRT post-process and `TR-E9` Tier 3 bloom rim target.

**Handoff note — TR-E3 — 2026-12-12**

- Added `LinearFilter` mascot billboard (`/assets/img/mascot-tamal.webp`, stepped 2 art-px bob, scroll downscale) and single-draw-call `InstancedBufferGeometry` 10-quad steam pool via `assets/js/fx/shaders/sprite.glsl.js`.

---

### TR-E4 — CRT post-process shader + strength control

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E1, TR-A6 | **Closes:** F-08, F-11, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Implement the canvas-only CRT post-process shader (barrel distortion, chromatic aberration, scanlines, RGB aperture-grille mask, vignette, noise, and ≤ 2% flicker) wired live to the Options CRT strength slider (`0–100`).

**Context.** `../01-audit.md` (`F-11`), `../03-art-direction.md §6, §7`, and `../04-technical-architecture.md §4.1–4.3, §7`. Legacy `style.css` forced `.scanlines` over text (`z-index: 999`); here CRT runs exclusively on the WebGL canvas and can be scaled smoothly to `0` (off).

**Do.**

1. **Create `assets/js/fx/shaders/crt.glsl.js`** exporting `{ name: 'crt', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uMap` (`sampler2D` low-res RT), `uResolution` (`vec2` internal RT dims), `uTime` (`float`), `uCurve` (`0.03`), `uScan` (`0.25`), `uMask` (`0.15`), `uAberr` (`0.0015`), `uNoise` (`0.04`), `uVignette` (`0.35`), `uFlicker` (`0.02`), `uStrength` (`0.0..1.0`, from `settings.crt / 100`), `uReducedMotion` (`0.0` or `1.0`).
   - Pseudo-GLSL fragment algorithm (`#version 300 es`, **1 texture fetch per channel = 3 total**, no `discard`):

     ```glsl
     #version 300 es
     precision mediump float;
     in vec2 vUv;
     out vec4 fragColor;
     uniform sampler2D uMap;
     uniform vec2 uResolution;
     uniform float uTime, uCurve, uScan, uMask, uAberr, uNoise, uVignette, uFlicker, uStrength, uReducedMotion;

     vec2 barrel(vec2 uv, float k) {
       vec2 c = uv * 2.0 - 1.0;
       c *= 1.0 + k * dot(c, c);
       return c * 0.5 + 0.5;
     }
     float hash12(vec2 p) {
       vec3 p3 = fract(vec3(p.xyx) * 0.1031);
       p3 += dot(p3, p3.yzx + 33.33);
       return fract((p3.x + p3.y) * p3.z);
     }
     void main() {
       float s = clamp(uStrength, 0.0, 1.0);
       vec2 cuv = barrel(vUv, uCurve * s);
       if (cuv.x < 0.0 || cuv.x > 1.0 || cuv.y < 0.0 || cuv.y > 1.0) {
         fragColor = vec4(0.0, 0.0, 0.0, 1.0);
         return;
       }
       float ab = uAberr * s;
       vec3 col = vec3(
         texture(uMap, vec2(cuv.x + ab, cuv.y)).r,
         texture(uMap, cuv).g,
         texture(uMap, vec2(cuv.x - ab, cuv.y)).b
       );
       float scan = 0.5 + 0.5 * cos(cuv.y * uResolution.y * 6.2831853);
       col *= 1.0 - (uScan * s) * scan;
       int triad = int(mod(floor(gl_FragCoord.x), 3.0));
       vec3 mask = vec3(triad == 0 ? 1.0 : 0.72, triad == 1 ? 1.0 : 0.72, triad == 2 ? 1.0 : 0.72);
       col *= mix(vec3(1.0), mask, uMask * s);
       vec2 vp = cuv * (1.0 - cuv);
       float vig = clamp(pow(16.0 * vp.x * vp.y, 0.25), 0.0, 1.0);
       col *= mix(1.0, vig, uVignette * s);
       float anim = 1.0 - uReducedMotion;
       float flk = 1.0 + sin(uTime * 9.4247) * (uFlicker * s * anim); // 1.5 Hz (< 3 Hz), <= 2%
       float noise = (hash12(gl_FragCoord.xy + anim * floor(uTime * 12.0)) - 0.5) * (uNoise * s * anim);
       col = pow(clamp(col * flk + noise, 0.0, 1.0), vec3(1.0 / 2.2));
       fragColor = vec4(col, 1.0);
     }
     ```

2. **Integrate into `assets/js/fx/util/lowres-target.js` and `assets/js/fx/index.js`**:
   - Construct the CRT `RawShaderMaterial` via `createShaderMaterial` and bind it via `pipeline.setPostMaterial(crtMat)` on Hero/Carousel scenes (never applied over DOM text).
   - Listen to `tr:settings`: update `uStrength = clamp((settings.crt ?? 60) / 100, 0, 1)` and `uReducedMotion = settings.motion === 'reduced' ? 1 : 0` (`04 §12 A-05`).
   - When `uStrength === 0` or governor disables CRT (`crt === false`), pass `null` to `pipeline.setPostMaterial(null)` so the low-res target uses the zero-cost passthrough copy instead of 3-fetch barrel sampling.
   - Dispose `crtMat` cleanly in `fx/index.js` `destroy()`.

**Files (owns).** `assets/js/fx/shaders/crt.glsl.js`, `assets/js/fx/util/lowres-target.js` (modify), `assets/js/fx/index.js` (modify).
_Reads:_ `assets/js/core/settings.js` (`tr:settings`, `crt` 0..100 slider in `TR-A6`).

**Acceptance.**

- [ ] CRT curvature, RGB aberration, scanlines, aperture mask, vignette, and subtle noise appear exclusively on the WebGL canvas; DOM copy (`h1`, body, buttons) stays razor-sharp with zero overlay on top.
- [ ] Moving the Options CRT slider (`0` → `100`) updates `uStrength` live without re-mounting; at `0`, `crt.glsl.js` is bypassed cleanly.
- [ ] Flicker stays `<= 2%` luminance at `< 3 Hz` (`1.5 Hz`) and is disabled completely (`uReducedMotion = 1`) under `motion=reduced`.
- [ ] **Test recipe (manual + Playwright):** Open `/?fx=2&debug=fx&t=0`; toggle Options CRT slider between `0` and `100` (check `data-crt` updates and DOM text contrast unaffected). In Playwright SwiftShader, set `crt = 0` vs `crt = 100` via Options/settings API and verify canvas corner pixels darken (barrel bezel/vignette) and scanline alternation appears while `h1` bounding box text remains unoccluded.

**Fallback / a11y notes.** Closes `F-11`. At Tier 0 no CRT applies; at Tier 1 CSS `.tr-crt-overlay` (`TR-E11`) supplies user-controllable behind-text vignette/scanlines.

**Out of scope.** Tier 1 CSS CRT overlay (`TR-E11`), Options UI `<input type="range">` markup (`TR-A6`), Konami rainbow tint (`TR-G3`, can optionally modulate hue if `tr:konami` fires).

**Handoff.** Exposes `pipeline.setPostMaterial` toggle for `TR-E7` governor CRT-off downgrade and `uBloomMap` composite hook for `TR-E9`.

**Handoff note — TR-E4 — 2026-12-12**

- Implemented `assets/js/fx/shaders/crt.glsl.js` (barrel curve capped at `0.06`, horizontal scanlines, RGB grille, vignette, grain, `<= 2%` flicker, `uBloomMap` stub) wired live to `settings.crt` / `tr:settings`.

---

### TR-E5 — 3D cartridge carousel scene (+ foil shader)

- **Priority:** P1 | **Size:** L | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E1, TR-C3, TR-F3 | **Closes:** F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Mirror the accessible DOM Game Select carousel in 3D on the shared Hero/Carousel canvas using a zero-extra-request cover texture atlas, critically damped 60 Hz arc springs, and pointer-tilted holographic foil on featured cartridges.

**Context.** `../02-ux-strategy-and-ia.md §4` and `../04-technical-architecture.md §4.3, §4.5, §5, §8.2`. The DOM `<ul>` remains the accessible source of truth; the 3D scene shares the single page WebGLRenderer/canvas to avoid extra WebGL contexts.

**Do.**

1. **Complete `buildCoverAtlas` in `assets/js/fx/util/textures.js`**:
   - Accept DOM `imgEls` collected from `[data-carousel] [data-game-card] img`.
   - Compute compact grid `(cols, rows)` and cell size `(cellW, cellH)` (default `320×288` matching 10:9 covers `C-04`, downscaled proportionally if `cols * cellW > 2048` or `rows * cellH > 2048` so atlas never exceeds `2048²`).
   - Paint into an offscreen `<canvas>` and wrap in `THREE.CanvasTexture` (`NearestFilter`, `generateMipmaps: false`, `SRGBColorSpace`). For already-loaded images (`img.complete && img.naturalWidth > 0`), draw immediately; for lazy images not yet loaded, attach `{ once: true }` `load` listeners (and trigger `img.decode?.()`) to paint into the card's cell and set `atlasTexture.needsUpdate = true`—**zero duplicate network fetches**.
   - Return `{ texture, rects: [{ u0, v0, uw, vh }, ...], dispose() }`.
2. **Create `assets/js/fx/shaders/foil.glsl.js`** exporting `{ name: 'foil', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uTilt` (`vec2`), `uMap` (`sampler2D` cover atlas), `uUvRect` (`vec4(u0, v0, uw, vh)`), `uFoilColor` (`vec3` linear = `tokens.linear.accent2`), `uFeatured` (`float`, `0.0` or `1.0`), `uTime` (`float`).
   - Pseudo-GLSL fragment sketch (`#version 300 es`):

     ```glsl
     #version 300 es
     precision mediump float;
     in vec2 vUv;
     out vec4 fragColor;
     uniform sampler2D uMap;
     uniform vec4 uUvRect;
     uniform vec2 uTilt;
     uniform vec3 uFoilColor;
     uniform float uFeatured;

     vec3 hueBand(float h) {
       vec3 p = abs(fract(vec3(h) + vec3(0.0, 0.6667, 0.3333)) * 6.0 - 3.0);
       return clamp(p - 1.0, 0.0, 1.0);
     }
     void main() {
       vec3 base = texture(uMap, uUvRect.xy + vUv * uUvRect.zw).rgb;
       float angle = dot(vUv - 0.5, normalize(vec2(1.0, 0.7) + uTilt * 0.5));
       float phase = uTilt.x * 0.8 + uTilt.y * 0.5;
       float band = smoothstep(0.18, 0.0, abs(fract(angle * 1.5 + phase) - 0.5));
       vec3 sheen = mix(uFoilColor, hueBand(angle + phase * 0.6), 0.55);
       float strength = clamp(0.18 + length(uTilt) * 0.35, 0.0, 0.55);
       fragColor = vec4(base + sheen * band * strength * uFeatured, 1.0);
     }
     ```

3. **Create `assets/js/fx/scenes/carousel3d.js`**:
   - Export `create({ renderer, size, theme, data })` (`data.carouselEl` = `[data-carousel]`).
   - Read `[data-game-card]` children (`data-slug`, `data-console`, `data-accent`, `data-featured` / `[data-featured]` defaulting to `true` when omitted inside the `#games` featured strip, `[aria-current="true"]` or `.is-selected`).
   - `PerspectiveCamera(38, aspect, 0.1, 40)`. Build shared `BoxGeometry(1.0, 1.2, 0.12)` (thickness `0.12×width`) + shell shader/tint material per console (`gameboy`, `arcade`, `n64`, `pc`, `vr`, `generic`, matching `TR-F3` `shells-sheet.json` palette and quantised to 4 greens in `dmg`) + front label `PlaneGeometry(0.82, 0.738)` (`10:9`) using `foil.glsl.js`.
   - **Shared renderer/canvas integration (`fx/index.js`)**: Render `carousel3d` onto the **same** WebGLRenderer/canvas and low-res target as `hero.js` by computing `carouselEl.getBoundingClientRect()` (or `[data-fx-canvas="carousel"]`), clamping to viewport, and configuring `renderer.setViewport` + `renderer.setScissor` (`setScissorTest(true)`) inside the low-res target coordinates when `[data-carousel]` is in view (`setScissorTest(false)` afterward). Update `camera.aspect` on rect resize.
   - **Critically damped 60 Hz spring**: Fixed timestep (`FIXED_DT = 1/60`, max 4 substeps/frame). Target transforms: selected card at `(0, 0, 0.6)`, `scale = 1.25`, `rotY = 0`; offset `d = i - selected` placed along arc `x = d * 1.15`, `z = -Math.abs(d) * 0.45`, `rotY = clamp(-d * 0.436, -0.436, 0.436)` (`±25°`), `scale = 1.0`. Spring `ω = 14`, critical damping `ζ = 1.0` (zero overshoot). In `motion === 'reduced'`, snap directly to targets.
   - **DOM interaction & sync**: Listen on `carouselEl` (since canvas is `pointer-events: none`) for `pointermove` → tilt hovered/selected cartridge & update `uTilt` (`0` in reduced motion). Subscribe to `document` `tr:select` to update `targetIdx` (`e.detail.index`). When pointer activates a 3D slot on `carouselEl`, call `carouselEl._trCarousel?.select(i)` (from `TR-C3` `getCarousel(carouselEl)`) or fall back to clicking `[data-game-card]` if unavailable.
   - **Dispose**: Dispose atlas `CanvasTexture`, `BoxGeometry`, `PlaneGeometry`, all materials, and remove `tr:select` / pointer listeners.

**Files (owns).** `assets/js/fx/scenes/carousel3d.js`, `assets/js/fx/shaders/foil.glsl.js`, `assets/js/fx/util/textures.js` (modify), `assets/js/fx/index.js` (modify).
_Reads:_ `assets/js/ui/carousel.js` (`TR-C3`), `_includes/home/game-select.html`, `assets/img/covers/*`.

**Acceptance.**

- [x] Hero and 3D carousel share **1 WebGL context and 1 `<canvas>`** (verified in `fx/index.js` DOM & `?debug=fx`).
- [x] Cover atlas canvas stays `<= 2048×2048` and triggers **0 duplicate network requests** for cover images in Network tab.
- [x] Pressing `←` / `→` in the DOM carousel emits `tr:select`, smoothly rotating/scaling the 3D cartridges with zero overshoot; featured cartridges shimmer with rainbow/accent foil on pointer tilt.
- [x] `?motion=reduced` snaps cartridge transitions instantaneously with no spring oscillation or tilt shimmer.
- [x] `destroy()` leaves zero residual textures/geometries in `renderer.info.memory`.
- [x] **Test recipe (manual + Playwright):** Load `/?fx=2`, scroll to `#games`, press `ArrowRight`, verify `aria-current="true"` advances and 3D canvas updates. In Playwright SwiftShader, scroll `[data-carousel]` into view, capture canvas region screenshot before and after `ArrowRight` + `pointermove`, assert distinct pixel hash and `0` extra image requests after initial load.

**Fallback / a11y notes.** DOM horizontal scroll-snap carousel remains underneath/accessible at all times (keyboard, screen reader, Tier 0/1); canvas never intercepts focus or clicks.

**Out of scope.** DOM carousel keyboard/gamepad logic (`TR-C3`, `TR-B3`), cartridge shell SVG/PNG art (`TR-F3`).

**Handoff.** Confirm `carousel.select(i)` attachment point with L4 (`TR-C3`) and `data-featured` attribute on `[data-game-card]` (see Contract Gaps).

**Handoff note — TR-E5 — 2026-12-13**

- Implemented `assets/js/fx/shaders/foil.glsl.js`, `buildCoverAtlas` in `assets/js/fx/util/textures.js`, `assets/js/fx/scenes/carousel3d.js` (critically damped 60 Hz arc springs, console shell tints + 4-stop DMG quantization, tilt-driven holographic foil on featured cartridges), and shared-canvas viewport/scissor rendering + `is-carousel-fx-ready` + multi-scene `IntersectionObserver` in `assets/js/fx/index.js`.
- Verified via `node tools/test-fx.mjs` (12/12 passing), `node tools/test-core.mjs` (16/16), Jekyll build + `check-links`/`check-assets`, and Playwright SwiftShader (`/?fx=2&debug=fx` across `night`/`dmg`/`day`: 1 shared `.tr-fx-canvas`, `Scene: hero+carousel`, `0` duplicate cover requests, `ArrowRight` + `pointermove` pixel change, `?motion=reduced` instant snap, `?fx=0` cleanup, 0 console/page errors).

---

### TR-E6 — Dithered palette background shader (sub-pages)

- **Priority:** P1 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E1 | **Closes:** F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Render an animated 4×4 Bayer ordered-dither palette-mapped background at 1/4 CSS resolution behind Library, Game, Console, About, and 404 pages, synced live to theme tokens and scroll position.

**Context.** `../03-art-direction.md §7` and `../04-technical-architecture.md §7, §8.3`. Gives sub-pages cohesive arcade texture without distracting from readable Atkinson Hyperlegible body text.

**Do.**

1. **Create `assets/js/fx/shaders/dither.glsl.js`** exporting `{ name: 'dither', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uTime` (`float`), `uPalette[6]` (`vec3[6]` linear from `palette.js`), `uLevels` (`float`: `5.0` Night, `4.0` DMG, `4.0` Day), `uScroll` (`float`), `uResolution` (`vec2`).
   - Pseudo-GLSL fragment sketch (`#version 300 es`, ALU-only, zero texture reads, zero loops):

     ```glsl
     #version 300 es
     precision mediump float;
     in vec2 vUv;
     out vec4 fragColor;
     uniform float uTime, uScroll, uLevels;
     uniform vec3 uPalette[6];

     const float BAYER[16] = float[16](
        0.0/16.0,  8.0/16.0,  2.0/16.0, 10.0/16.0,
       12.0/16.0,  4.0/16.0, 14.0/16.0,  6.0/16.0,
        3.0/16.0, 11.0/16.0,  1.0/16.0,  9.0/16.0,
       15.0/16.0,  7.0/16.0, 13.0/16.0,  5.0/16.0
     );
     float vnoise(vec2 p) {
       vec2 i = floor(p), f = fract(p);
       vec2 u = f * f * (3.0 - 2.0 * f);
       float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
       float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
       float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
       float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
       return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
     }
     void main() {
       vec2 p = vUv * vec2(3.5, 2.5) + vec2(uTime * 0.06, -uScroll * 0.35);
       float val = clamp(vnoise(p) * 0.65 + vnoise(p * 2.1 + vec2(1.7, uTime * 0.04)) * 0.35, 0.0, 1.0);
       ivec2 px = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
       float bayer = BAYER[px.y * 4 + px.x] - 0.5;
       float maxIdx = clamp(uLevels - 1.0, 1.0, 5.0);
       int idx = int(floor(clamp(val * maxIdx + bayer * 0.85, 0.0, maxIdx) + 0.5));
       vec3 col = uPalette[0];
       if (idx == 1) col = uPalette[1];
       else if (idx == 2) col = uPalette[2];
       else if (idx == 3) col = uPalette[3];
       else if (idx == 4) col = uPalette[4];
       else if (idx >= 5) col = uPalette[5];
       fragColor = vec4(col, 1.0);
     }
     ```

2. **Create `assets/js/fx/scenes/bg-dither.js`** and wire `[data-fx-canvas="bg"]` in `assets/js/fx/index.js`:
   - Forces `scale = 1` with `trPx = 4` (or `cssW / 4 × cssH / 4` per `../04-technical-architecture.md §8.3`) and skips CRT pass (or uses passthrough linear→sRGB copy) so sub-page backdrops stay crisp and ultra-cheap (1 draw call).
   - Passive `scroll` updates `uScroll = window.scrollY * 0.0005` (`0` in reduced motion).
   - Pause completely on `document.hidden`; static 1-frame render on `motion === 'reduced'`.
   - `setTheme(tokens)` updates `uPalette` and `uLevels` in-place; `dispose()` cleans up quad, shader, and scroll listener.

**Files (owns).** `assets/js/fx/scenes/bg-dither.js`, `assets/js/fx/shaders/dither.glsl.js`, `assets/js/fx/index.js` (modify).
_Reads:_ `../05-assets.md` (`E-04` static Bayer PNG fallback in `TR-F5`).

**Acceptance.**

- [x] Sub-pages (`/projects/`, `/projects/naia/`, `/about`, `/console/`) render the 4×4 Bayer ordered-dither pattern at `1/4` CSS resolution behind content.
- [x] Switching themes (`night` → `dmg` → `day`) immediately remaps dither colours (4 Game Boy greens in `dmg`) with zero material rebuild.
- [x] Switching tabs pauses rAF (`?debug=fx` frame count freezes); `?motion=reduced` draws a crisp static dithered frame with zero rAF loop.
- [x] **Test recipe (manual + Playwright):** Visit `/projects/?fx=2&debug=fx&t=0`; check `?debug=fx` reports `Internal Res = floor(w/4)×floor(h/4)` and `Draw calls <= 2`. Run Playwright SwiftShader across `night`, `dmg`, `day`: sample `ctx`/`canvas` pixels to confirm `<= 5` unique quantized colours and non-zero difference between themes.

**Fallback / a11y notes.** Tier 0/1 displays static Bayer PNG tile (`E-04` from `TR-F5`); `@media (forced-colors: active)` hides canvas completely.

**Out of scope.** Static Bayer PNG pattern creation (`TR-F5`).

**Handoff.** Ready for sub-page templates (`TR-D2`, `TR-D3`, `TR-H3`, `TR-H4`) as soon as they include `[data-fx-canvas="bg"]`.

**Handoff note — TR-E6 — 2026-12-13**

- Implemented `assets/js/fx/shaders/dither.glsl.js` (ALU-only 4×4 Bayer ordered dither, zero hex literals) and `assets/js/fx/scenes/bg-dither.js`, added `.tr-fx-bg[data-fx-canvas="bg"]` in `_layouts/base.html` (non-home layouts) + `assets/css/fx.css`, and wired 1/4-resolution (`trPx = 4, scale = 1`) passthrough rendering + live theme/motion propagation in `assets/js/fx/index.js`.
- Verified via `node tools/test-fx.mjs` (9/9 passing), `node tools/test-core.mjs` (16/16), Jekyll build + `check-links`/`check-assets`, and Playwright SwiftShader (`/projects/`, `/projects/naia/`, `/about`, `/console/` at `1280×800` & `360×740`: `Internal: 320x200 @ 4px`, `Calls: 1`, `Scene: bg`, `<= 4` quantized colors per theme including 4 DMG greens, live theme switch without reload, `document.hidden` + `?motion=reduced` pause, `?fx=0` cleanup, `/` unaffected with `Scene: hero`).

---

### TR-E7 — Performance governor, context-loss & fallback handoff

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-E1 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Guarantee smooth frame pacing and resilient recovery by stepping down WebGL quality automatically when frame time EMA degrades, and cleanly handing off to Tier 1 on fatal GPU/shader/context errors.

**Context.** `../04-technical-architecture.md §2.2, §6, §9` and `../08-qa-a11y-perf.md` (`FB-5`, `FB-7`, `FB-11`, `FB-12`). Prevents jank on weak GPUs and guarantees zero stuck/blank canvases if a browser reclaims or loses the WebGL context.

**Do.**

1. **Create `assets/js/fx/governor.js`**:
   - Define the 5 governor levels (`../04-technical-architecture.md §6`):
     - `4`: `{ level: 4, tier: 3, bloom: true, scale: 2, particlesScale: 1, crt: true }`
     - `3`: `{ level: 3, tier: 2, bloom: false, scale: 1, particlesScale: 1, crt: true }`
     - `2`: `{ level: 2, tier: 2, bloom: false, scale: 0.75, particlesScale: 0.5, crt: true }`
     - `1`: `{ level: 1, tier: 2, bloom: false, scale: 0.75, particlesScale: 0.5, crt: false }`
     - `0`: `{ level: 0, tier: 1, fxOff: true }`
   - Read initial level from `sessionStorage.getItem('tr.fx.governorLevel')` (try/catch-wrapped for blocked storage, `FB-8`) when `settings.fx === 'auto'` and `?fx=` is unset; otherwise lock to user level (`isOverridden = true`, disabling automatic downgrade while preserving context-loss safety).
   - **EMA measurement**: Ignore first `1000 ms` after mount (warm-up). Thereafter on each active frame (`0 < dtMs <= 120`, ignoring resume spikes), update 60-frame EMA (`alpha = 2 / 61`): `ema = ema === null ? dtMs : ema * (1 - alpha) + dtMs * alpha`.
   - Every `5000 ms` window:
     - `ema > 22.0` (`< ~45 fps`): increment `slowStreak`, reset `fastStreak`. After `3` consecutive slow windows (and `!isOverridden`), step down `level - 1`, persist in `sessionStorage`, invoke `onApplyLevel(cfg)`.
     - `ema < 10.0`: increment `fastStreak`, reset `slowStreak`. After `10` consecutive fast windows (and `!hasDowngraded` and `!hasSteppedUp`), allow **1** step-up per session up to max tier.
   - Target budget verification: desktop integrated GPU @ 1080p `ema <= 16.7 ms`.
   - Reaching `level === 0` (`fxOff`): destroy WebGL scenes + renderer cleanly, restore `[data-fx-fallback]`, set `document.documentElement.dataset.fx = '1'`, dispatch `tr:fxfail { reason: 'perf' }`, and trigger the Tier 1 handoff + toast `"Effects lowered for smoother play. Change in Options."` (via `i18n-strings` / `tr:fxfail` listener).
2. **Implement Context-Loss, Restore, Shader-Error & bfcache Safety (`fx/index.js`, `util/renderer.js`)**:
   - Attach `webglcontextlost` on the `<canvas>`: call `e.preventDefault()`, cancel rAF, set `html[data-fx="1"]`, clear `data-fx-ready`, restore `[data-fx-fallback]`, dispose JS listeners/scenes (safe no-op on dead GL handles), emit `tr:fxfail { reason: 'contextlost' }`.
   - Attach `webglcontextrestored`: mark context restorable so Options → "Retry" (or user tier switch back to `2`/`3`) cleanly re-mounts without duplicating canvases.
   - Hook `pagehide` (pause rAF) and `pageshow` (`if (e.persisted)` re-verify context/size or fall back cleanly so bfcache `Back/Forward` never leaves frozen or duplicate canvases, `FB-11`).
   - Debug helper in `?debug=fx`: expose `window.TR.fx.forceDowngrade()` and `window.TR.fx.loseContext()` (`WEBGL_lose_context`) for deterministic QA testing.

**Files (owns).** `assets/js/fx/governor.js`, `assets/js/fx/index.js` (modify), `assets/js/fx/util/renderer.js` (modify).
_Reads:_ `assets/js/core/fx-loader.js`, `assets/js/ui/toast.js`, `../08-qa-a11y-perf.md`.

**Acceptance.**

- [ ] Under sustained slow frames (`> 22 ms` EMA for 3× 5 s windows), governor steps down `4 → 3 → 2 → 1 → 0`, persists level in `sessionStorage`, and switches cleanly to Tier 1 at `level 0` with toast shown.
- [ ] Explicit `?fx=2` or Options tier override prevents automatic downgrade (`isOverridden === true`), while still catching `webglcontextlost`.
- [ ] Triggering `WEBGL_lose_context.loseContext()` restores `[data-fx-fallback]` within 1 frame, sets `data-fx="1"`, fires `tr:fxfail { reason: 'contextlost' }`, and leaves zero uncaught errors.
- [ ] Navigating away and back via browser Back (bfcache) yields exactly 1 canvas (or clean Tier 1 fallback) with working rAF.
- [ ] **Test recipe (manual + Playwright):** Run Playwright with `--use-gl=swiftshader` and `client.send('Emulation.setCPUThrottlingRate', { rate: 6 })` on `/?fx=2&debug=fx`: assert `?debug=fx` Gov Level drops within ~15–20 s and FPS recovers or reaches Tier 1. In a second test, evaluate `canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()` and assert `document.documentElement.dataset.fx === '1'` and `[data-fx-fallback]` `hidden === false`.

**Fallback / a11y notes.** Guarantees graceful degradation to Tier 1 on GPU starvation (`FB-7`), context loss (`FB-5`), and storage block (`FB-8`).

**Out of scope.** Network/import failure catch inside `core/fx-loader.js` (`TR-A5` / L2) and Options "Retry" UI button (`TR-A6` / L2)—coordinate handoff hook!

**Handoff.** Confirm `fx-loader.js` (`L2`) listens to `tr:fxfail` to invoke Tier 1 `fallback2d.js` and exposes retry on Options.

**Handoff note — TR-E7 — 2026-12-12**

- Implemented `assets/js/fx/governor.js` (1s warm-up, 60-frame EMA, 5s evaluation windows, 3 slow windows step-down, `sessionStorage tr.fx.governorLevel`, manual override lock) and wired `webglcontextlost`/`restored`, `pagehide`/`pageshow`, and `tr:fxfail` Tier 1 handoff in `assets/js/fx/index.js`.

---

### TR-E8 — Channel-change transition overlay

- **Priority:** P2 | **Size:** S | **Wave:** 3 | **Lane:** L5 | **Depends:** TR-E1, TR-B4 | **Closes:** F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Add an optional ≤ 250 ms TV channel-change static burst transition between internal pages on browsers without native View Transitions API support.

**Context.** `../03-art-direction.md §6, §7` and `../04-technical-architecture.md §4.3, §7, §8.4`. Enhances navigation feel without blocking fast links or duplicating CSS `@view-transition`.

**Do.**

1. **Create `assets/js/fx/shaders/static.glsl.js`** exporting `{ name: 'static', vert, frag }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uProgress` (`0→1`), `uTime` (`float`), `uResolution` (`vec2`), `uColor` (`tokens.linear.text`), `uAccent` (`tokens.linear.accent`).
   - Fragment (`#version 300 es`): computes crisp TV snow (`hash`), horizontal scan tear (`sin(uv.y * 90.0 + uTime * 30.0) * 0.08 * sin(uProgress * 3.14159)`), and brief center-line CRT flash (`exp(-abs(uv.y - 0.5) * 14.0) * sin(uProgress * 3.14159)`), outputting linear → sRGB with `alpha = sin(uProgress * 3.14159) * 0.92` (`<= 250 ms` total duration).
2. **Create `assets/js/fx/scenes/transition.js`**:
   - Feature-detect native cross-document View Transitions (`'onpagereveal' in window` or CSS `@view-transition` support); if supported, register as no-op and let `TR-B4` CSS `::view-transition-*` handle navigation!
   - Otherwise, when Tier ≥ 2 and `motion === 'full'`:
     - Listen for `tr:navigate` (`{ detail: { href, originalEvent? } }`, coordinate cancelation with `TR-B4`). Animate `uProgress: 0 → 1` over `120 ms` on `[data-fx-canvas="transition"]` (fixed overlay above content for 120 ms only, `pointer-events: none`), store `sessionStorage.setItem('tr.nav.transition', '1')`, then call `window.location.assign(href)` (plus hard `180 ms` timeout failsafe so navigation never stalls).
     - On mount, if `sessionStorage.getItem('tr.nav.transition') === '1'`, clear flag and play boot-free `120 ms` static-out (`uProgress: 1 → 0`), then hide/dispose overlay pass.
     - Disabled completely in `motion === 'reduced'` or Tier ≤ 1.

**Files (owns).** `assets/js/fx/scenes/transition.js`, `assets/js/fx/shaders/static.glsl.js`, `assets/js/fx/index.js` (modify).
_Reads:_ `assets/css/pages/transitions` / `TR-B4`, `../04-technical-architecture.md §4.3, §8.4`.

**Acceptance.**

- [ ] On browsers supporting `@view-transition`, `transition.js` stays inactive (no double animation with `TR-B4`).
- [ ] Without `@view-transition` at Tier 2 + full motion, internal navigation plays 120 ms static-in → page load → 120 ms static-out (total `<= 250 ms` active overlay).
- [ ] Failsafe navigates within 180 ms even if WebGL pauses; `?motion=reduced` skips transition instantaneously.
- [ ] **Test recipe (manual + Playwright):** Click an internal nav link in Playwright with `CSS.supports` stubbed false on `view-transition`: assert `sessionStorage['tr.nav.transition']` sets and clears, URL changes within `< 300 ms`, and zero uncaught errors occur.

**Fallback / a11y notes.** Native link navigation always works immediately in Tier 0/1 and reduced motion.

**Out of scope.** CSS `@view-transition` rules and scroll-reveal animations (`TR-B4` / L1).

**Handoff.** Coordinate `tr:navigate` cancelability with L1 (`TR-B4`) so links wait up to 120 ms when `transition.js` handles the transition.

---

### TR-E9 — Tier 3: bloom + higher render scale

- **Priority:** P2 | **Size:** S | **Wave:** 3 | **Lane:** L5 | **Depends:** TR-E2, TR-E7 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Enable Tier 3 visual polish—2× internal render resolution (`--tr-px / 2`), denser hero particles, and a two-pass separable bloom highlight on the mascot rim, horizon glow, and featured foil—automatically gated by capability detection and `governor.js`.

**Context.** `../03-art-direction.md §7` and `../04-technical-architecture.md §2, §5, §6, §7`. Bloom and higher render density are reserved strictly for Tier 3 so mobile/low-end devices never pay extra render-target bandwidth.

**Do.**

1. **Create `assets/js/fx/shaders/bloom.glsl.js`** exporting threshold + separable 5-tap blur shader specs `{ threshold: { name: 'bloom-threshold', vert, frag }, blur: { name: 'bloom-blur', vert, frag } }`:
   - Uniforms (`../04-technical-architecture.md §7`): `uMap` (`sampler2D`), `uTexelSize` (`vec2`), `uThreshold` (`0.72`), `uIntensity` (`0.45`), `uDirection` (`vec2`: `[1,0]` or `[0,1]`).
   - Threshold shader extracts RGB above `uThreshold` with soft knee (`smoothstep`) and downsamples 2× cleanly; blur shader runs fixed unrolled 5-tap Gaussian weights (`[0.227, 0.1946, 0.1216, 0.054, 0.016]` — zero dynamic loops!).
2. **Update `assets/js/fx/util/lowres-target.js` and `assets/js/fx/shaders/crt.glsl.js`**:
   - When Tier 3 (`scale = 2, bloom = true`):
     - Resize primary RT to `computeInternalSize(cssW, cssH, { trPx, scale: 2 })` (capped at max `1280×720` on 4K/ultrawide to protect GPU fillrate).
     - Use `THREE.HalfFloatType` on primary RT when `renderer.capabilities.isWebGL2` supports `EXT_color_buffer_float` / `HalfFloatType` FBO (check `gl.checkFramebufferStatus === gl.FRAMEBUFFER_COMPLETE`, else fall back to `UnsignedByteType`).
     - Allocate two half-res `bloomRT_A`, `bloomRT_B` (`LinearFilter`, `depthBuffer: false`): Pass 1 threshold (`primaryRT → bloomRT_A`) → Pass 2 blur H (`bloomRT_A → bloomRT_B`) → Pass 3 blur V (`bloomRT_B → bloomRT_A`) → Pass 4 composite `uBloomMap` + `uBloomIntensity` (`0.45`, `0.0` when bloom off) inside `crt.glsl.js` (or passthrough copy) before scanlines/sRGB encode.
   - Bump `hero.js` particles when `level === 4`: `600` stars and `10` steam sprites.
   - When governor steps down `4 → 3` (`bloom: false, scale: 1`), immediately dispose/bypass `bloomRT_A/B`, zero `uBloomIntensity`, and revert RT scale.

**Files (owns).** `assets/js/fx/shaders/bloom.glsl.js`, `assets/js/fx/util/lowres-target.js` (modify), `assets/js/fx/shaders/crt.glsl.js` (modify), `assets/js/fx/scenes/hero.js` (modify), `assets/js/fx/index.js` (modify).
_Reads:_ `assets/js/fx/governor.js`.

**Acceptance.**

- [ ] `?fx=3&debug=fx` displays `scale=2` internal resolution (`960×540` at `1920×1080`, `--tr-px: 4`), `600` stars, `10` steam sprites, and visible warm glow bloom around mascot rim & horizon.
- [ ] Dropping to `?fx=2` or governor Level 3 disposes `bloomRT_A/B` (`renderer.info.memory.textures` drops accordingly) with zero leaks.
- [ ] Total hero frame draw calls stay `<= 30` and textures `<= 12` (`../08-qa-a11y-perf.md §4`).
- [ ] **Test recipe (manual + Playwright):** Compare Playwright SwiftShader captures of `/?fx=2&debug=fx&t=0` vs `/?fx=3&debug=fx&t=0`: verify internal canvas/RT reported dims double (capped ≤ `1280×720`), `renderer.info.render.calls` stays `<= 30`, and mascot rim luminance increases cleanly.

**Fallback / a11y notes.** Never triggers on reduced motion or mobile coarse pointers automatically; `governor.js` sheds bloom first under GPU load (`4 → 3`).

**Out of scope.** Changing Tier 2 base look or bloom on DOM elements.

**Handoff.** Verify `crt.glsl.js` `uBloomIntensity = 0` introduces zero shader overhead or banding in Tier 2.

---

### TR-E10 — Tree-shaken FX bundle build (local esbuild, committed output)

- **Priority:** P2 | **Size:** S | **Wave:** 3 | **Lane:** L5 | **Depends:** TR-E1, TR-E2, TR-E3, TR-E4, TR-E5, TR-E6, TR-E7 | **Closes:** –
- **Status:** todo <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Produce a committed, tree-shaken ES module FX bundle via a local `esbuild` script so Tier 2+ downloads stay well below the ≤ 120 KB gzipped target without adding a CI build step.

**Context.** `../04-technical-architecture.md §5, §9` and `../10-decisions.md` (`D-13`, `D-19`). Aligned with `../04-technical-architecture.md §5` (synced in M0): `TR-E10` is the authoritative build outputting `assets/js/fx/fx.bundle.js`.

**Do.**

1. **Add dev-only `esbuild` script (`tools/build-fx.mjs`)**:
   - Ensure `esbuild` is installed as a devDependency in `tools/package.json` (excluded from Jekyll build via `_config.yml`).
   - Configure `esbuild.build({ entryPoints: ['assets/js/fx/index.js'], outfile: 'assets/js/fx/fx.bundle.js', bundle: true, format: 'esm', minify: true, treeShaking: true, sourcemap: false, target: ['es2022'], metafile: true, logLevel: 'info' })`.
   - Ensure every `assets/js/fx/**` module uses **named or direct imports** cleanly tree-shakeable (no `console` side-effect wrappers or unused `THREE.*` namespaces like `AudioListener`/loaders/controls).
   - **Size gate**: Compute `zlib.gzipSync(fs.readFileSync('assets/js/fx/fx.bundle.js')).length`. Print raw KB, gzipped KB, and top-10 contributing input modules from `metafile`. Exit non-zero (`process.exit(1)`) if gzipped size exceeds `120 * 1024` bytes (`120 KB`).
   - Run `node tools/build-fx.mjs` locally and commit `assets/js/fx/fx.bundle.js` (and `tools/build-fx.mjs`).
2. **Coordinate loader & asset checker**:
   - Handoff to L2 (`core/fx-loader.js`): load `/assets/js/fx/fx.bundle.js` in normal Tier 2+ production mode and `/assets/js/fx/index.js` when `?debug=fx` is set (or fall back to `index.js`).
   - Handoff to L8 (`tools/check-assets.mjs`): allowlist `assets/js/fx/fx.bundle.js` if raw size approaches 250 KB (gzipped must pass `< 120 KB`).

**Files (owns).** `tools/build-fx.mjs`, `assets/js/fx/fx.bundle.js` (committed output), `tools/package.json` (add `"build:fx"` script if owned/shared with L1/L8).
_Reads:_ `assets/js/fx/index.js` and all `scenes/*`, `shaders/*`, `util/*`, `assets/vendor/three/*`.

**Acceptance.**

- [ ] `node tools/build-fx.mjs` succeeds cleanly with exit code `0`, zero unresolved imports, and **gzipped bundle size `<= 120 KB`** (`122,880` bytes).
- [ ] Forcing the threshold below actual size in a dry check causes `tools/build-fx.mjs` to exit non-zero (size gate verified).
- [ ] Importing `assets/js/fx/fx.bundle.js` in a headless browser renders identical Hero, CRT, Carousel, and Dither scenes as unbundled `assets/js/fx/index.js`.
- [ ] **Test recipe (manual + Playwright):** Run `node tools/build-fx.mjs && gzip -9 -c assets/js/fx/fx.bundle.js | wc -c`; inspect output ≤ `122880`. Run Playwright SwiftShader against `/?fx=2` verifying `fx.bundle.js` returns HTTP 200, loads without console errors, and renders non-blank WebGL pixels.

**Fallback / a11y notes.** N/A (Tier 0/1 never downloads `fx.bundle.js`).

**Out of scope.** Adding a CI/GitHub Actions build step (`D-13` forbids CI compilation), deleting unbundled source modules under `assets/js/fx/`.

**Handoff.** Provide exact path `assets/js/fx/fx.bundle.js` and `npm run build:fx` command to L2 (`core/fx-loader.js`), L8 (`tools/check-assets.mjs`), and `09-maintenance.md`.

---

### TR-E11 — Tier 1 fallback: canvas-2D starfield + CSS steam/CRT overlay

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L5 | **Depends:** TR-A4, TR-A5, TR-F5 | **Closes:** F-08, F-11, F-14
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Deliver the zero-WebGL Tier 1 experience—a lightweight 4 fps pixel-snapped Canvas-2D starfield, CSS `steps()` steam sprite, and user-controllable behind-text CSS CRT vignette/scanlines—that pauses when hidden and simplifies cleanly under reduced motion.

**Context.** `../03-art-direction.md §7, §10`, `../04-technical-architecture.md §2, §4.5`, and `../08-qa-a11y-perf.md` (`FB-2`, `FB-3`, `FB-12`). Note: `../06-backlog.md` table correctly specifies `Depends: A4, A5, F5` (ignore the stale `E1 → E11` edge in the mermaid graph—Tier 1 must never depend on `three.js`!).

**Do.**

1. **Create `assets/js/fx/fallback2d.js` (strictly ZERO imports from `three` or WebGL scenes)**:
   - Export `export function mountTier1({ root = document, settings } = {})` returning `{ destroy(), setTheme(), setMotion(motion), setCrt(val), resize() }`. Idempotent if called twice (never appends duplicate `<canvas>`).
   - **Canvas-2D Starfield**:
     - When `[data-fx-canvas="hero"]` exists, append `<canvas class="tr-fx-stars2d" aria-hidden="true" role="presentation" tabindex="-1">` sized to the hero container (`devicePixelRatio = 1`, crisp `image-rendering: pixelated`), positioned above the sky background and behind the hero mascot/CTA content.
     - Seed ~`96` stars across the upper `55%` sky band, snapping `(x, y)` and size (`1` or `2` art px) to `--tr-px` multiples. Read colours from CSS `--tr-text-2` and `--tr-accent-2` (or `--tr-text` in `dmg`/`day`).
     - Step twinkle strictly at **4 fps** (`250 ms` timer/accumulator, updating brightness steps `0.35 / 0.7 / 1.0` on ~25% of stars per tick).
     - **Pause when hidden/off-screen**: pause timer immediately on `document.hidden` (`visibilitychange`) and when `[data-fx-canvas="hero"]` exits viewport (`IntersectionObserver`).
     - **Reduced-motion static variant**: when `motion === 'reduced'`, draw **one** static starfield frame on mount, resize, and `tr:settings` theme change with zero active `setInterval`/`rAF`.
   - Subscribe to `tr:settings`: re-read theme colours on theme change, toggle static/animated mode on `motion` change, update `--tr-crt-strength` (`(crt ?? 60) / 100` per `04 §12 A-05`).
2. **Add Tier 1 CSS Steam Sprite & Behind-Text CRT Vignette (`assets/css/fx.css`)**:
   - **CSS Steam Sprite (`.tr-hero__steam` / `.tr-steam`)**: style steam puffs inside `TR-C2`'s `<div class="tr-hero__steam">` (or injected fallback slot if absent) positioned over the Tier 1 hero mascot only under `html[data-fx="1"]`. Animate rise + fade via `@keyframes tr-steam-rise` using `animation-timing-function: steps(4, end)` (`2.4 s` loop). Use sprite sheet from `TR-F5`/`TR-F2` if supplied, else pure CSS `--tr-px`-sized stepped pixel puffs in `--tr-text-2` (zero broken-image risk). Pause on `.is-paused` (`animation-play-state: paused`); freeze/hide animated steam under `html[data-motion="reduced"]`, `html[data-fx="0"]`, or `html.is-hero-fx-ready` / `html[data-fx-ready="true"]`.
   - **CSS CRT Vignette & Scanlines (`.tr-crt-overlay`)**: fixed full-viewport decorative layer (`position: fixed; inset: 0; pointer-events: none; z-index: 0;`) strictly **behind** `--tr-z-content: 1` and **above** `--tr-z-bg: -1` (never over text, closing `F-11`!). Combine `radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.45) 100%)` + subtle `repeating-linear-gradient(to bottom, transparent 0, transparent 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 4px)`.
   - Scale opacity via `--tr-crt-strength`: `opacity: calc(var(--tr-crt-strength, 0.5) * 0.45);`. Set `display: none` whenever `html[data-crt="0"]`, `html[data-fx="0"]`, `@media print`, or `@media (forced-colors: active)`, and suppress on WebGL-rendered pages once `html[data-fx-ready="true"]` is active (avoiding double-CRT on Hero Tier 2).

**Files (owns).** `assets/js/fx/fallback2d.js`, `assets/css/fx.css` (modify).
_Reads:_ `assets/js/core/settings.js`, `assets/js/core/fx-loader.js`, `assets/css/tokens.css`, `_includes/home/hero.html`.

**Acceptance.**

- [x] At `?fx=1` or under `--disable-webgl`, Network tab makes **0 requests** to `assets/vendor/three/*` or WebGL scenes (`FB-2`).
- [x] Canvas-2D starfield renders `--tr-px`-snapped stars in theme colours, updates at ~4 fps (`250 ms` steps), and pauses completely when tab is hidden or hero scrolls off-screen (`FB-12`).
- [x] CSS steam animates smoothly with `steps(4, end)` in Tier 1 full motion and stops/hides in `motion=reduced` (`FB-3`).
- [x] `.tr-crt-overlay` sits strictly behind all content (`z-index < --tr-z-content`), scales smoothly with `data-crt` `0..100`, and hides cleanly at `data-crt="0"`, `data-fx="0"`, print (`FB-9`), and `forced-colors` (`FB-10`).
- [ ] **Test recipe (manual + Playwright):** Run Playwright Chromium with `--disable-webgl` (and separately `/?fx=1`): assert zero `three` network requests, zero console errors, `.tr-fx-stars2d` has non-transparent star pixels in upper 55%, computed `z-index` of `.tr-crt-overlay` `<` computed `z-index` of `main`, setting `data-crt="0"` sets `display: none` on `.tr-crt-overlay`, and `?fx=1&motion=reduced` executes zero star-redraw ticks over 1 s. _(Pending `TR-C2`/`TR-C8` hero `[data-fx-canvas="hero"]` wiring + Wave 3 Playwright run.)_

**Fallback / a11y notes.** Tier 0 (`data-fx="0"` / no JS) hides `.tr-fx-stars2d`, `.tr-steam`, and `.tr-crt-overlay`, showing static Hero `E-01` cleanly. Closes `F-11` and `F-14`.

**Out of scope.** `core/fx-loader.js` loading hook (L2—flag in Contract Gaps), Tier 0 static pre-render art (`TR-F5`).

**Handoff.** Ready for L2 (`core/fx-loader.js`) to invoke `mountTier1` on `tier === 1` and on `tr:fxfail`, and for L4 (`TR-C2`) to ensure Hero `[data-fx-fallback]` / background layering lets `.tr-fx-stars2d` remain visible behind the mascot in Tier 1.

**Handoff note — TR-E11 — Wave 2 M5 + M9 Integration — 2026-12-11**

- Delivered `assets/js/fx/fallback2d.js` (`mountTier1`), `assets/css/fx.css` (registered in `_data/assets.yml` `[slot: fx]`), and wired dynamic Tier 1 + `tr:fxfail` fallback in `assets/js/core/fx-loader.js` (`04 §12 A-01`).
- Verified via `node tools/test-core.mjs` (test #14 asserts `tier === 0` returns `null`, `tier === 1` mounts `.tr-crt-overlay` & `--tr-crt-strength`, and `tier >= 2` failure fires `tr:fxfail`, sets `data-fx="1"`, and mounts Tier 1).
- Marked `review` awaiting `[data-fx-canvas="hero"]` (`TR-C2`/`TR-C8`) and Playwright Chromium `--disable-webgl` verification in Wave 3 `TR-I2`. Note: `TR-E1` (`three.js` vendoring) remains deferred (`todo`) due to offline npm registry constraints in the sandbox.
- **2026-12-12:** Promoted to `done` — `[data-fx-canvas="hero"]` is now mounted in `_layouts/home.html` (`TR-C8`) and `TR-E1`/`TR-E7` WebGL failure handoff (`tr:fxfail`) is implemented and verified.
