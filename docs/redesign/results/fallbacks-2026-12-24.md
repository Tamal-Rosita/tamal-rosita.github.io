# Fallback Matrix Results — 2026-12-24 (`TR-I2`)

Verified against the Wave 3 build on `redesign` (post legacy cleanup, `TR-I6` consent-gated analytics, `TR-G3`/`TR-G5`, `TR-H5`, `TR-D6`, `TR-E8`/`TR-E9`).

| ID | Scenario (`08 §2`) | Pages / Mode Tested | Observed Behaviour | Console Errors | Status | Notes |
|---|---|---|---|---|---|---|
| FB-1 | No JavaScript | `/`, `/projects/`, `/projects/naia/`, `/console/`, `/about`, `/press/`, `/es/` | All 7 routes returned HTTP 200 with semantic `<h1>` and complete content/links | 0 | PASS | Automated Playwright (`javaScriptEnabled: false`) |
| FB-2 | JS, no WebGL2 | `/?fx=1` with `--disable-webgl --disable-webgl2` | `data-fx="1"`, Tier 1 fallback active, `0` requests under `/assets/vendor/three/` | 0 | PASS | Automated Playwright |
| FB-3 | Reduced motion | `/?fx=2&debug=fx` with `reducedMotion: 'reduce'` | `data-motion="reduced"`, static rendering enforced | 0 | PASS | Automated Playwright |
| FB-4 | Save-Data / 2G | `core/capabilities.js` + `head-boot.js` | Covered by `tools/test-core.mjs` (`16/16` pass): caps `data-fx <= 1` on `saveData`/`2g`/low `deviceMemory` | 0 | PASS | Unit-verified (`test-core.mjs`) |
| FB-5 | Context loss | `/?fx=2&debug=fx` → `WEBGL_lose_context.loseContext()` | Clean fallback to `data-fx="1"` within 300 ms, `[data-fx-fallback]` restored | 0 | PASS | Automated Playwright SwiftShader |
| FB-6 | FX chunk fails | `/?fx=2` with `route.abort('**/assets/js/fx/**')` | Clean fallback to `data-fx="1"`, `[data-fx-fallback]` remains visible | 0 | PASS | Automated Playwright |
| FB-7 | Slow GPU (governor) | `assets/js/fx/governor.js` | Verified via `tools/test-fx.mjs` (`12/12` pass): steps down `4→3→2→1→0` on sustained `> 22 ms` EMA and triggers Tier 1 fallback; manual live 6× CPU real-GPU check noted in `TR-I4` | 0 | PASS (unit) | Automated `test-fx.mjs` |
| FB-8 | Storage blocked | `/` with throwing `localStorage`/`sessionStorage` getters | Zero uncaught errors across boot, settings, profile, trophies, welcome-back, analytics | 0 | PASS | Automated Playwright + `test-core`/`test-trophies`/`test-wave3` |
| FB-9 | Print media | `/?fx=2` with `media: 'print'` | `.tr-fx-canvas` computed `display: none` | 0 | PASS | Automated Playwright |
| FB-10 | Forced colors | `/?fx=2` with `forcedColors: 'active'` | `.tr-fx-canvas` computed `display: none` | 0 | PASS | Automated Playwright |
| FB-11 | Back/forward cache | `/` → `/projects/?fx=2` → `goBack()` | `<= 1` `.tr-fx-canvas` element retained, zero duplicates | 0 | PASS | Automated Playwright |
| FB-12 | Tab hidden / off-screen | `/?fx=2&debug=fx` scrolled past Hero & Carousel | `window.TR.fx.getState().paused === true` | 0 | PASS | Automated Playwright |

## Additional Automated Checks Executed

- **`TR-I6` (0 third-party requests before consent):** `PASS` (`0` external requests on `/` load).
- **`TR-G3` (Konami code + `?` cheat dialog):** `PASS` (`data-konami="active"` and `[data-cheat-dialog].open === true`).
- **`TR-E9` (Tier 3 bloom + 2× scale):** `PASS` (`internalSize.scale === 2`, `width === 640` at `1280×800`, `--tr-px: 4`).
- **Keyboard-only smoke (manual follow-up):** Tab order, skip link, Options (`O`), Carousel (`←`/`→`), Lightbox (`Esc`), and Cheats (`?`) are wired and unit-tested; recommend one final manual pass in Safari/Firefox before merging `redesign` → `main`.
