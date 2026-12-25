# WS-I — Quality & Release

> Lane(s): L8 (`TR-I1`–`TR-I5`, `TR-I7`–`TR-I8`) · L1 (`TR-I6`) · Owns: `tools/` test scripts (`lint-links`, `check-assets`, `check-i18n`, `validate-games`, `test-a11y`, `test-lh`, `test-visual`, `backlog-stats.mjs`, `tools/README.md`), `docs/redesign/results/**`, `docs/redesign/screenshots/**`, `docs/redesign/09-maintenance.md`, `docs/redesign/placeholders.md` (audit), `_includes/analytics.html` (`TR-I6`), release cutover (`TR-I7`) · Reads: `docs/redesign/01-audit.md`, `02-ux-strategy-and-ia.md`, `03-art-direction.md`, `04-technical-architecture.md`, `05-assets.md`, `06-backlog.md`, `07-agent-playbook.md`, `08-qa-a11y-perf.md`, `10-decisions.md`
> Workstream goal: Build the dev-only automated quality harness, verify all fallback tiers, accessibility, performance budgets, and cross-browser/device compatibility, finalise documentation and analytics consent handling, and execute a clean single cutover to `main` plus a 2-week post-launch review.
> Shared rules: All `tools/` dependencies stay `devDependencies` (never loaded in runtime HTML or shipped to `_site`). Reference `../08-qa-a11y-perf.md` and `../04-technical-architecture.md §9` instead of duplicating tables; store raw tool reports in `tools/reports/` (git-ignored) and human-readable summaries in `docs/redesign/results/`.

## Issues

### TR-I1 — Test harness: Lighthouse, axe, Playwright matrix, link & asset checkers

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L8 | **Depends:** A1 | **Closes:** F-18, F-23
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Give every lane and L8 a reproducible, dev-only Node CLI suite under `tools/` to build the Jekyll site and run link, asset, i18n, game-schema, accessibility, Lighthouse, visual regression, and backlog-stats checks before merge.

**Context.** GitHub Pages builds Jekyll without Node CI (`../04-technical-architecture.md §1`), so verification must run locally via dev-only Node scripts (`../05-assets.md §3.7`, `../08-qa-a11y-perf.md`). Automated gates catch `F-18` raw source leaks, `F-23` theme contrast bugs, broken `ref` links, and performance regressions early.

**Do.**

1. Inspect `package.json`, `.gitignore`, and `_config.yml` created in `TR-A1`. If `tools/reports/` is missing from `.gitignore`, or `tools/`, `node_modules/`, `package.json`, `package-lock.json` are missing from `_config.yml` `exclude`, post a handoff request to L1 (`TR-A1`) rather than editing L1-owned files directly.
2. Add dev-only Node dependencies in `package.json` (`playwright`, `@axe-core/playwright`, `lighthouse`, `js-yaml`, `pixelmatch`, `pngjs`, plus a lightweight gzip-capable static server or Node `http`+`zlib` helper `tools/serve-site.mjs` for `_site`). Keep all runtime site assets zero-dependency.
3. Implement npm scripts and backing `tools/*.mjs` modules:
   - `build:site`: runs `bundle exec jekyll build` when Ruby/Bundler is installed locally, or `docker compose run --rm --no-deps jekyll bundle exec jekyll build` when using the repo's Docker setup; exits non-zero on Liquid/Jekyll errors.
   - `lint:links` (`tools/check-links.mjs`): crawls built `_site/**/*.html`; fails on broken internal `href`/`src`/`#fragment` targets, missing `/assets/` files, missing `<link rel="alternate" hreflang>` targets, or invalid external URLs (add optional `--external` flag for live HEAD checks).
   - `check:assets` (`tools/check-assets.mjs`): enforces `../05-assets.md §3.7` & `§3.3` — fails if `_site/assets/` or `assets/` contains `.kra`, `.psd`, `.aseprite`, `.mp4 > 1 MB`, or any file `> 250 KB` outside an explicit allowlist (`assets/vendor/three/three.module.min.js` checked via gzip budget `≤ 200 KB` when bundled, `assets/video/*.mp4|webm` `≤ 600 KB`). Warn/check hero images `> 80 KB` and standard raster images `> 60 KB` unless allowlisted.
   - `check:i18n` (`tools/check-i18n.mjs`): loads `_data/i18n/en.yml` and `_data/i18n/es.yml`; fails on missing keys in either locale, empty/placeholder values, or mismatched `ref` page pairs in `_site`.
   - `check:games` (`tools/validate-games.mjs`, shipped in `TR-D1`): validates every `_projects/*.md` front-matter entry against the `TR-D1` schema (`layout`, `title`, `lang`, `ref`, `console`, `link`, `description` `≤ 140` chars, `cover`, `cover_focus`), verifies EN/ES `ref` symmetry, and checks that each `cover` file exists.
   - `test:a11y` (`tools/test-a11y.mjs`): starts `tools/serve-site.mjs`, runs `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) across the URL list in `../08-qa-a11y-perf.md §1` (`/` , `/projects/`, `/projects/naia/`, `/projects/supermassive-whitehole/` or available jam game, `/console/`, `/about`, `/404.html`, plus `/news/` and `/styleguide/` when present, and `/es/…` mirrors) × 3 themes (`?theme=night|dmg|day`) × EN/ES. Exits non-zero on any serious/critical violation; writes JSON + Markdown summary to `tools/reports/a11y.json`.
   - `test:lh` (`tools/test-lh.mjs`): runs Lighthouse programmatically against served `_site` on mobile (Moto G Power, 4× CPU, Slow 4G) and desktop over `/`, `/projects/`, `/projects/naia/`, `/console/`, `/about`, asserting budgets from `../04-technical-architecture.md §9` (Accessibility `≥ 95`, Perf `≥ 90` baseline target, LCP `≤ 2.0 s`, CLS `≤ 0.05`, first-load Tier 0/1 transfer `≤ 250 KB`, 0 third-party requests). Saves HTML/JSON reports under `tools/reports/` (git-ignored).
   - `test:visual` (`tools/test-visual.mjs`): captures Playwright screenshots (`--use-gl=swiftshader`) across pages × 4 viewports (`360×740`, `768×1024`, `1280×800`, `1920×1080`) × 3 themes (`night`, `dmg`, `day`) × tiers `0/1/2` (`?fx=0|1|2&theme=…&debug=fx&t=0` to freeze WebGL `uTime` per `../08-qa-a11y-perf.md §5`). Supports `--update-baseline` and `--diff` mode using `pixelmatch` (`≤ 2 %` diff tolerance).
4. Implement `tools/backlog-stats.mjs`: parses `../06-backlog.md §2` master table rows directly, prints counts for `P0`, `P1`, `P2`, total issues, and `done/wip/review/blocked/todo` breakdown, and warns if the summary line in `06-backlog.md` diverges from the parsed table counts.
5. Also capture the pre-redesign `main` baseline if `../01-audit.md §4` still has unmeasured rows (`npx lighthouse` mobile on `/`, `/projects/`, `/projects/naia/`, `/about`) into `docs/redesign/results/baseline-main.md` for `TR-I3`/`TR-I8`.
6. Document exact commands, flags, prerequisites (Docker/Ruby, Playwright Chromium), and expected pass/fail thresholds in `tools/README.md`.

**Files (owns).** `tools/serve-site.mjs`, `tools/check-links.mjs`, `tools/check-assets.mjs`, `tools/check-i18n.mjs`, `tools/validate-games.mjs`, `tools/test-a11y.mjs`, `tools/test-lh.mjs`, `tools/test-visual.mjs`, `tools/backlog-stats.mjs`, `tools/README.md`, `tools/reports/` (git-ignored runtime output), `docs/redesign/results/baseline-main.md` (create). _Reads:_ `package.json`, `_config.yml`, `.gitignore`, `_data/i18n/*.yml`, `_projects/*.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../08-qa-a11y-perf.md`.

**Acceptance.**

- [x] `npm run build:site`, `lint:links`, `check:assets`, `check:i18n`, `check:games`, `test:a11y`, `test:lh`, `test:visual`, and `node tools/backlog-stats.mjs` all execute cleanly against a built `_site/`. _(Harness fully operational: `build:site`, `lint:links`, `check:assets`, `check:i18n`, `check:games`, `check:images`, `check:contrast`, `test:core`, `test:fx`, `test:a11y` 48/48, `test:visual` 288/288, and `backlog-stats.mjs` PASS; `test:lh` executes cleanly across all 5 routes × mobile/desktop, surfaced and verified the `/projects/naia/` CLS fix (`0.0722` → `0`), and logged remaining Wave 3 `TR-I6`/`TR-I3` product findings in `## Bugs` per Out of Scope.)_
- [x] `check:assets` fails deterministically when a test `.kra` or `> 250 KB` non-allowlisted asset is placed in `assets/`, and passes on valid allowlisted vendored/video assets.
- [x] `test:a11y` evaluates every core URL across `night`, `dmg`, `day`, and EN/ES using `?theme=` hooks (`../04-technical-architecture.md §12`). _(48/48 route/theme combinations PASS, 0 serious/critical violations.)_
- [x] `test:visual` captures 360/768/1280/1920 viewports at tiers `0/1/2` with `--use-gl=swiftshader`, freezes WebGL time (`t=0`), and stores reports in `tools/reports/` without dirtying `git status`. _(288/288 screenshots captured with 0 failures.)_
- [x] `tools/backlog-stats.mjs` outputs exact P0/P1/P2 counts parsed from `../06-backlog.md`.
- [x] `tools/README.md` lists commands, environment setup, and pass/fail thresholds.

**Fallback / a11y notes.** `test:visual` explicitly exercises Tier 0 (`?fx=0`), Tier 1 (`?fx=1`), and Tier 2 (`?fx=2` under SwiftShader); `test:a11y` enforces WCAG 2.2 AA rules across all 3 themes (`night`, `dmg`, `day`) and both languages (`en`, `es`).

**Out of scope.** Fixing product/code failures uncovered by the checks (log them in the owning workstream's `## Bugs` section per `../08-qa-a11y-perf.md §6`); modifying `_config.yml`, `.gitignore`, or `package.json` runtime dependencies outside L1 handoff.

**Handoff.** Notify L5 (`TR-E1`/`TR-E2`) if `?debug=fx&t=0` needs explicit `uTime = 0` freeze support in `assets/js/fx/index.js` (`../04-technical-architecture.md §12` omits `t=0`). Provide working npm scripts and `tools/README.md` to all lanes (used in `../07-agent-playbook.md §2` PR checklist and Wave 3 `TR-I2`–`TR-I5`, `TR-I7`).

**Handoff note — TR-I1 — Wave 2 M8 + M9 Integration — 2026-12-11**

- Delivered `tools/{serve-site,check-links,check-assets,backlog-stats,test-a11y,test-lh,test-visual}.mjs`, updated `tools/package.json` & `tools/README.md`, and added `tools/reports/` to `.gitignore`.
- Verified `check-links.mjs --dir /tmp/tr-verify-site`, `check-assets.mjs --site-dir /tmp/tr-verify-site`, and `backlog-stats.mjs` exit `0`. Marked `review` because `test-a11y`, `test-lh`, and `test-visual` require `npm --prefix tools install --no-save --prefer-offline playwright @axe-core/playwright lighthouse` before live execution.

**Handoff note — TR-I1 — 2026-12-13**

- Installed `playwright@1.66.0`, `@axe-core/playwright@4.13.0`, `lighthouse@12.8.2` as `devDependencies` in `tools/package.json` (`tools/package-lock.json`), installed Playwright Chromium v1259, updated `tools/README.md §1`, and fixed browser executable resolution (`test-lh.mjs`) and boot-overlay / Tier 2 `data-fx-ready` readiness waits (`test-visual.mjs`) without altering budgets or thresholds.
- Captured pre-redesign `main` (`cc85cd5`) Lighthouse mobile baseline into `docs/redesign/results/baseline-main.md`.
- Executed full live suite against built `_site/` (`72d20db`): `build:site`, `lint:links` (42 HTML files), `check:assets`, `check:i18n`, `check:games`, `check:images`, `check:contrast`, `test:core` (16/16), `test-fx.mjs` (12/12), `backlog-stats.mjs`, `test:a11y` (48/48 route/theme pairs, 0 violations), and `test:visual` (288/288 captures) all PASS. `test:lh` ran cleanly across all 5 routes (mobile + desktop × 3 runs; all scored `a11y=100`, 9/10 `perf >= 95`), caught the `/projects/naia/` CLS/lazy-LCP bug (fixed & verified at `CLS = 0`), and logged remaining Wave 3 `TR-I6` (`thirdPartyCount=1` eager `gtag.js`) and `TR-I3` (Slow 4G LCP/transfer tuning) items in `## Bugs`. Promoted `TR-I1` to `done` (harness complete; fixing product perf/analytics belongs to Wave 3 `TR-I3`/`TR-I6`).

---

### TR-I2 — Fallback verification: no-JS, reduced-motion, no-WebGL, context loss

- **Priority:** P0 | **Size:** M | **Wave:** 3 | **Lane:** L8 | **Depends:** most of W2 | **Closes:** F-14, F-22, F-24
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Prove that every page, interaction, and theme remains complete, readable, and WCAG 2.2 AA accessible when JS, WebGL2, motion, storage, or GPU performance fail or are disabled.

**Context.** DOM-first progressive enhancement (`../04-technical-architecture.md §2`) only guarantees `G6` if every degradation path in `../08-qa-a11y-perf.md §2` (`FB-1`–`FB-12`) and `§3` is exercised after Wave 2 integration (`C8`, `D2`, `D3`, `E7`, `E11`, `H3`, `H4`).

**Do.**

1. Run `npm run build:site`, `npm run test:a11y`, and `npm run lint:links` against the integrated `redesign` build.
2. Execute the 12 fallback scenarios (`FB-1` through `FB-12`) defined in `../08-qa-a11y-perf.md §2` across `/`, `/projects/`, `/projects/naia/`, `/console/`, `/about`, and `/404.html` (plus `/es/` spot checks):
   - **Automatable via Playwright:** `FB-1` (`javaScriptEnabled: false`), `FB-2` (`?fx=1` and `--disable-webgl` asserting 0 requests matching `/assets/js/fx/*`), `FB-3` (`reducedMotion: 'reduce'` + `?motion=reduced`), `FB-4` (`Save-Data: on` + 2G throttle asserting `data-fx` ≤ 1 and transfer `≤ 250 KB`), `FB-5` (`WEBGL_lose_context.loseContext()` asserting `tr:fxfail`, static fallback, toast, and Options → Retry), `FB-6` (`route.abort('**/assets/js/fx/**')`), `FB-8` (override `localStorage`/`sessionStorage` setters to throw `SecurityError`), `FB-9` (`media: 'print'`), `FB-10` (`forcedColors: 'active'`), `FB-12` (tab hidden / scrolled past hero asserting `?debug=fx` frame counter pauses).
   - **Manual DevTools passes:** `FB-7` (Chrome 6× CPU throttle + SwiftShader verifying governor steps down within ~5 s, shows toast, and keeps FPS `≥ 30`) and `FB-11` (navigate away and browser Back/Forward verifying bfcache restores or cleanly re-mounts without duplicate `<canvas>` elements).
3. Run the **Keyboard-only smoke pass** (`../08-qa-a11y-perf.md §3`, `../02-ux-strategy-and-ia.md §6`):
   - Tab from page load: verify skip link appears first and moves focus to `#main`; verify Motion and Sound toggles are reachable within 2 Tab stops (`../04-technical-architecture.md §10`).
   - Operate `[data-carousel]` with `←`/`→`/`Enter` (`aria-current="true"` moves, info panel updates); verify `O` opens Options only when no text input is focused; verify `Esc` closes Options `<dialog>`, screenshot lightbox `<dialog>`, and `?` cheat-code dialog and returns focus to the triggering element.
   - Confirm visible focus indicator (`--tr-focus`, `≥ 3:1`) in `night`, `dmg`, and `day` themes, zero keyboard traps, and usable layout at `200 %` zoom and `320 px` width without horizontal scroll.
4. Run the **Screen reader smoke pass** (`../08-qa-a11y-perf.md §3`) on NVDA + Firefox/Chrome, VoiceOver + Safari, and/or TalkBack over `/`, `/projects/`, `/projects/naia/`, `/console/`, and Options:
   - Verify landmarks (`header`, `nav`, `main`, `footer`), one `<h1>` per page, `aria-live="polite"` announcements on carousel selection and library search count, `aria-hidden="true"` on canvases and decorative UI icons, descriptive cartridge `alt` text (`F-22`), and valid interactive card semantics without nested links (`F-24`).
5. Record all results in `docs/redesign/results/fallbacks-<date>.md` and `docs/redesign/results/a11y-<date>.md` using the results template below, and file any `S0`/`S1`/`S2` defects into the owning workstream's `## Bugs` section (`../08-qa-a11y-perf.md §6`).

```markdown
## Fallback Matrix Results — <YYYY-MM-DD> (<commit-sha>)

| ID    | Scenario (`08 §2`)      | Pages / Mode Tested                                         | Observed Behaviour | Console Errors | Status    | Defect / Notes |
| ----- | ----------------------- | ----------------------------------------------------------- | ------------------ | -------------- | --------- | -------------- |
| FB-1  | No JavaScript           | `/`, `/projects/`, `/projects/naia/`, `/console/`, `/about` | …                  | 0              | PASS/FAIL | …              |
| FB-2  | JS, no WebGL2           | …                                                           | …                  | …              | …         | …              |
| FB-3  | Reduced motion          | …                                                           | …                  | …              | …         | …              |
| FB-4  | Save-Data / 2G          | …                                                           | …                  | …              | …         | …              |
| FB-5  | Context loss            | …                                                           | …                  | …              | …         | …              |
| FB-6  | FX chunk fails          | …                                                           | …                  | …              | …         | …              |
| FB-7  | Slow GPU (governor)     | …                                                           | …                  | …              | …         | …              |
| FB-8  | Storage blocked         | …                                                           | …                  | …              | …         | …              |
| FB-9  | Print                   | …                                                           | …                  | …              | …         | …              |
| FB-10 | Forced colors           | …                                                           | …                  | …              | …         | …              |
| FB-11 | Back/forward cache      | …                                                           | …                  | …              | …         | …              |
| FB-12 | Tab hidden / off-screen | …                                                           | …                  | …              | …         | …              |
```

**Files (owns).** `docs/redesign/results/fallbacks-<date>.md`, `docs/redesign/results/a11y-<date>.md` (create), plus optional reusable Playwright spec under `tools/` if helpful. _Reads:_ `../08-qa-a11y-perf.md §2–§3`, `../04-technical-architecture.md §2, §10`.

**Acceptance.**

- [ ] `docs/redesign/results/fallbacks-<date>.md` records all `FB-1`–`FB-12` scenarios from `../08-qa-a11y-perf.md §2` as `PASS` with evidence.
- [ ] `docs/redesign/results/a11y-<date>.md` records `test:a11y` clean (0 serious/critical axe violations across all 3 themes & EN/ES), Lighthouse Accessibility `≥ 95`, keyboard-only pass, and screen reader smoke notes.
- [ ] Zero unresolved `S0` or `S1` defects remain open before `TR-I7` cutover.

**Fallback / a11y notes.** This issue _is_ the comprehensive verification gate for every fallback tier (`0`–`3`), `prefers-reduced-motion`, `prefers-color-scheme`, `forced-colors`, print, keyboard-only operation, and screen-reader semantics.

**Out of scope.** Fixing source bugs directly inside CSS/JS/Liquid outside L8 ownership (log defects in owning `WS-*.md` `## Bugs` sections); cross-browser matrix beyond screen-reader browser pairings (`TR-I4`).

**Handoff.** Deliver signed-off `fallbacks-<date>.md` and `a11y-<date>.md` to `TR-I7` cutover checklist; verify any bug fixes landed by other lanes are re-tested before marking `done`.

---

### TR-I3 — Performance budget verification & tuning

- **Priority:** P0 | **Size:** M | **Wave:** 3 | **Lane:** L8 | **Depends:** W2 | **Closes:** F-16, F-19
- **Status:** review <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Verify the redesigned site meets every weight, speed, and frame-time budget in `../04-technical-architecture.md §9` under realistic mobile throttling, validate the runtime FX governor on a low-end profile, and log results against the `01-audit.md §4` baseline.

**Context.** The legacy home page transfers ~3 MB for 4 visuals (`F-16`) and loads third-party Google Fonts (`F-19`) and eager GA (`F-20`). `../08-qa-a11y-perf.md §4` defines the cutover gate; `TR-I6` (analytics deferral) must also be coordinated so first paint triggers 0 third-party requests.

**Do.**

1. Build `_site` (`npm run build:site`) and serve it via the gzip-enabled static server (`tools/serve-site.mjs`, matching GitHub Pages gzip transfer). Confirm `../01-audit.md §4` baseline numbers (or `docs/redesign/results/baseline-main.md` from `TR-I1`) are available for comparison.
2. Run the **Lighthouse measurement protocol** (`../08-qa-a11y-perf.md §4`):
   - Profile: Mobile (Moto G Power emulation, **4× CPU slowdown**, **Slow 4G** network) × **3 runs**, take **median** for `/`, `/projects/`, `/projects/naia/`, `/console/`, and `/about`. Also run Desktop unthrottled/standard check for regression sanity.
   - Test both Tier 0/1 default path (`?fx=0` / `?fx=1`) and Tier 2 path (`?fx=2` or `auto` on capable headless GPU).
   - Record medians for: LCP, CLS, INP/TBT, total transfer bytes (HTML gz, CSS+fonts gz, hero LCP image, JS core gz, FX chunk gz), total request count, JS execution time, and third-party requests on first paint.
   - Verify the cutover gate (`../08-qa-a11y-perf.md §4`): all `../04-technical-architecture.md §9` budgets met on Tier 0/1, Tier 2 LCP within `±200 ms` of Tier 1, and CLS `= 0` (`≤ 0.05`) when FX mounts.
3. Run the **Runtime GPU, memory & governor validation**:
   - Chrome Performance trace (10 s on `/` hero at `1920×1080`) → record p50/p95 frame time (`≤ 16.7 ms` on integrated GPU).
   - `?debug=fx` `renderer.info` check on hero → verify textures `≤ 12`, geometries `≤ 20`, draw calls `≤ 30`.
   - Chrome Task Manager heap/memory check before and after navigating across 5 pages → verify delta `≤ 20 MB` (confirming `dispose()` cleanup).
   - **Low-end governor validation:** under **6× CPU throttle** + software GL (`--use-gl=swiftshader`), load `/` with `?fx=3` or `auto` on a simulated low-end profile; observe `assets/js/fx/governor.js` (`../04-technical-architecture.md §6`) detecting avg frame time `> 22 ms` for 3 consecutive 5 s windows, stepping down (`bloom off → scale ×0.75 / particles ×0.5 → CRT pass off → Tier 1`), posting the toast `"Effects lowered for smoother play. Change in Options."`, and storing the downgraded state in `sessionStorage` without overriding explicit user `?fx=` selection on context-safe levels.
4. Execute the **Tuning checklist** whenever any metric exceeds or sits within 10 % of its `../04-technical-architecture.md §9` budget (file targeted `## Bugs` / handoff tasks to L1, L2, L5, or L6):
   - **Image sizes:** hero LCP WebP `≤ 80 KB` with explicit `width`/`height`; below-fold images `loading="lazy"`; non-hero images `≤ 60 KB`; no unoptimised PNGs left in `assets/img/`.
   - **Preload & priority:** `fetchpriority="high"` and `<link rel="preload" as="image" imagesrcset=...>` on hero LCP image only; `<link rel="preload" as="font" type="font/woff2" crossorigin>` strictly limited to Jersey 15 Regular and Atkinson Hyperlegible Regular (`../03-art-direction.md §3`).
   - **Font subsetting:** verify `assets/fonts/*.woff2` total `≤ 60 KB` for critical subsets (Latin + Latin-1 `ñ¿¡áéíóúü` + arrows) and CSS `≤ 25 KB gz` (`≤ 90 KB gz` combined).
   - **JS & FX splitting:** verify `core` JS `≤ 25 KB gz`; `fx/index.js` + `three.module.min.js` never requested at Tier 0/1 and deferred after `load` + `requestIdleCallback` at Tier 2+; if FX chunk exceeds `200 KB gz`, trigger `TR-E10` (`esbuild` tree-shaken `fx.bundle.js` targeting `≤ 120 KB gz`).
   - **Defer analytics:** verify 0 third-party network requests before first paint (`_includes/analytics.html` deferred/gated via `TR-I6` — flag as `S0/S1` blocker if legacy eager `gtag.js` is still active).
5. Write the final report (with pre/post comparison table vs `01-audit.md §4`) to `docs/redesign/results/perf-<date>.md`.

**Files (owns).** `docs/redesign/results/perf-<date>.md` (create). _Reads:_ `../01-audit.md §4`, `../03-art-direction.md §3`, `../04-technical-architecture.md §5–§6, §9`, `../08-qa-a11y-perf.md §4`, `tools/reports/lh-*.json`.

**Acceptance.**

- [ ] `docs/redesign/results/perf-<date>.md` contains 3-run median Lighthouse mobile (4× CPU + Slow 4G) and desktop results for `/`, `/projects/`, `/projects/naia/`, `/console/`, and `/about`.
- [ ] All `../04-technical-architecture.md §9` budgets pass on Tier 0/1 (`≤ 250 KB` first load, LCP `≤ 2.0 s`, CLS `≤ 0.05`, 0 third-party requests on first paint) and Tier 2/3 (`≤ 500 KB`, FX chunk `≤ 200 KB gz`, LCP delta `≤ 200 ms`).
- [ ] Governor step-down under low-end (6× CPU throttle + SwiftShader), `renderer.info` counts, and 5-page memory delta (`≤ 20 MB`) are recorded and passing.
- [ ] Pre-redesign (`01-audit.md §4`) vs post-redesign comparison table is populated.

**Fallback / a11y notes.** Validates Tier 0/1 baseline performance for low-end mobile devices (`"Luis"` persona in `../02-ux-strategy-and-ia.md §1`) and ensures deferred FX never triggers CLS or blocks input responsiveness (INP).

**Out of scope.** Editing assets, CSS, JS, or Liquid templates directly outside L8 (handoff tuning items to L1/L2/L5/L6); shipping tree-shaken `fx.bundle.js` (`TR-E10`).

**Handoff.** Deliver `docs/redesign/results/perf-<date>.md` to `TR-I7` cutover gate and attach summary metrics for `TR-I8` post-launch comparison.

---

### TR-I4 — Cross-browser & device pass

- **Priority:** P1 | **Size:** M | **Wave:** 3 | **Lane:** L8 | **Depends:** W2 | **Closes:** –
- **Status:** wip <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Verify visual fidelity, WebGL rendering, interactive controls, and modern CSS features across target desktop and mobile browsers/devices, documenting known platform risks and any fallbacks or bug fixes required.

**Context.** Automated Playwright runs only exercise headless Chromium (`../08-qa-a11y-perf.md §1`). Real-world browsers differ sharply in WebGL context limits, iOS audio policies, View Transitions, `<dialog>`, `:has()`, and `@layer` cascade behavior.

**Do.**

1. Test the built site (via local network preview or staging URL) across the `../08-qa-a11y-perf.md §1` matrix:
   - **Desktop:** Chrome / Edge (current), Firefox (current), Safari 17+ (macOS).
   - **Mobile:** Safari 17+ (iOS), Samsung Internet (Android), Chrome on a low-end Android device (e.g., Moto G / mid-low Snapdragon or emulated equivalent).
2. Explicitly test and log the **6 known platform risk areas** on each target:
   - **Safari WebGL limits & shader compatibility:** navigate across 5+ pages including `/` and `/projects/` to verify single shared renderer reuse and `dispose()` cleanup never exhausts Safari's active WebGL context cap (8–16 contexts); verify `#version 300 es` shaders (`fwidth` in `grid.glsl.js`, `NearestFilter` `WebGLRenderTarget`, `SRGBColorSpace`) compile with 0 GL warnings and recover cleanly after tab sleep/wake.
   - **iOS audio unlock:** confirm Sound defaults to `off` (`D-17`), and toggling sound ON or activating `[data-sfx]` on iOS Safari calls `AudioContext.resume()` inside the synchronous tap/click gesture handler so `sfx.js` plays blips without throwing or blocking UI.
   - **View Transitions support:** verify `@view-transition { navigation: auto }` (`TR-B4`) works smoothly in supporting browsers (Chromium, Safari 18.2+) and degrades cleanly (zero flash, broken scroll, or stuck transition canvas) on Firefox and Safari 17.
   - **`<dialog>` support:** test Options (`TR-A6`), screenshot lightbox (`TR-D5`), and `?` cheats dialog — verify top-layer stacking above sticky HUD nav and mobile bottom tabs, `::backdrop` dither rendering, `Esc` dismissal, iOS Safari dynamic viewport height/scroll-lock, and readable `<details>` fallback at Tier 0.
   - **`:has()` support:** inspect all `:has()` selectors across CSS (`layout`, `library`, `components`) on Firefox, Safari 17+, and Samsung Internet; ensure no critical layout or filter state breaks if unsupported on older mobile browsers.
   - **`@layer` cascade support:** verify `@layer reset, tokens, base, layout, components, themes, pages, fx, utilities;` (`../04-technical-architecture.md §4.6`) resolves theme overrides (`night`, `dmg`, `day`) identically across engines, including checking Samsung Internet dark-mode force-dark doesn't invert Night theme unreadable.
   - **Mobile/touch checks:** verify `100svh` hero with collapsing address bar, bottom tab bar + `env(safe-area-inset-bottom)`, `≥ 44×44 px` touch targets, `pointer: coarse` auto-capping FX `≤ 2`, and no custom pixel cursor artifacts on touch.
3. Record findings in `docs/redesign/results/compat-<date>.md` using the compatibility table template below, clearly marking real hardware vs simulator/BrowserStack runs, and log `S0`/`S1`/`S2` defects into owning workstream `## Bugs` sections.

```markdown
## Browser & Device Compatibility — <YYYY-MM-DD> (<commit-sha>)

| Browser / OS / Device      | Method (Real/Sim) | Auto Tier | Hero & Carousel | WebGL / Shader Risks | iOS Audio Unlock | `<dialog>` & View Transitions | `@layer` & `:has()` | Touch / Safe Area | Status    | Bugs |
| -------------------------- | ----------------- | --------- | --------------- | -------------------- | ---------------- | ----------------------------- | ------------------- | ----------------- | --------- | ---- |
| Chrome (Desktop)           | …                 | …         | …               | …                    | N/A              | …                             | …                   | N/A               | PASS/FAIL | …    |
| Edge (Desktop)             | …                 | …         | …               | …                    | N/A              | …                             | …                   | N/A               | …         | …    |
| Firefox (Desktop)          | …                 | …         | …               | …                    | N/A              | … (no MPA VT fallback)        | …                   | N/A               | …         | …    |
| Safari 17+ (macOS)         | …                 | …         | …               | …                    | …                | …                             | …                   | N/A               | …         | …    |
| Safari 17+ (iOS)           | …                 | …         | …               | …                    | …                | …                             | …                   | …                 | …         | …    |
| Samsung Internet (Android) | …                 | …         | …               | …                    | …                | …                             | …                   | …                 | …         | …    |
| Chrome (Low-end Android)   | …                 | …         | …               | …                    | …                | …                             | …                   | …                 | …         | …    |
```

**Files (owns).** `docs/redesign/results/compat-<date>.md` (create). _Reads:_ `../08-qa-a11y-perf.md §1`, `../04-technical-architecture.md §2, §4.6, §5, §8.4, §10`.

**Acceptance.**

- [ ] Compatibility matrix in `docs/redesign/results/compat-<date>.md` covers Chrome/Edge, Firefox, Safari 17+ (macOS + iOS), Samsung Internet, and low-end Android Chrome with explicit verdicts for all 6 risk areas.
- [ ] All `S0`/`S1` cross-browser defects (especially Safari WebGL crashes, `<dialog>` traps, or unreadable themes) are logged and resolved prior to cutover.
- [ ] Graceful degradation verified where View Transitions or tier 2+ features are unsupported (e.g., Firefox, Safari 17, low-end Android).

**Fallback / a11y notes.** Ensures Firefox/older browsers missing View Transitions or specific WebGL2 capabilities stay fully functional and accessible at Tier 0/1; checks touch tap targets (`≥ 44 px`) and safe areas on mobile devices.

**Out of scope.** Modifying CSS/JS code directly inside L8 (file defects in owning `WS-*.md` `## Bugs` sections); automated Playwright matrix covered by `TR-I1`.

**Handoff.** Share `docs/redesign/results/compat-<date>.md` and any unresolved `S2`/`S3` polish notes with `TR-I7` and `TR-I8`.

---

### TR-I5 — Docs finalisation, screenshots, placeholder audit

- **Priority:** P0 | **Size:** M | **Wave:** 3 | **Lane:** L8 | **Depends:** W2 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Finalise maintainer and contributor documentation, archive annotated screenshots of the finished build, ensure zero unwaived placeholders remain, and record the v0.4.0 changelog before cutover.

**Context.** `../05-assets.md §5` blocks cutover if any placeholder remains without owner waiver, while the repo's root `README.md` and `docs/*-walkthrough.md` still describe the legacy v1 layout, categories, and flat `assets/` layout.

**Do.**

1. **Finalise `docs/redesign/09-maintenance.md`:** review every `**(planned)**` section in the planner draft against implemented `redesign` files and scripts, verify accuracy, and remove the `**(planned)**` markers and draft banner:
   - Adding/updating games in `_projects/` (required front matter, `ref:` EN/ES pairing, `cover_focus`, `itch_only`, `featured`, `order`, cover & OG generation).
   - Adding news (`_data/news.yml`), jams (`_data/jams.yml`), console specs (`_data/console.yml` if created in `TR-H4`), trophies (`_data/trophies.yml`), team/collaborators (`_data/team.yml`, `_data/collaborations.yml`), and translations (`_data/i18n/{en,es}.yml` namespaces).
   - Running asset pipelines (`tools/optimize-images.mjs`, `tools/make-og.mjs`, `_source/` discipline) and all `tools/` QA commands + thresholds from `TR-I1` (verify whether `npm run contrast` exists or update `§5` to reference `npm run test:a11y`).
   - Updating vendored three.js (`assets/vendor/three/VERSION.md`), optional `fx.bundle.js` (`TR-E10`), theme tokens (`assets/css/tokens.css`, `themes/*.css`), release checklist (`§8`), and troubleshooting (`§9`).
2. **Annotated screenshots:** run `npm run test:visual` on the near-final build and store clean, annotated screenshots per page (`/`, `/projects/`, `/projects/naia/`, `/console/`, `/about`, `/404.html`, plus `/news/` and `/styleguide/` if shipped) × themes (`night`, `dmg`, `day`) × tiers (`0`, `1`, `2`) under `docs/redesign/screenshots/v0.4.0/` (`../08-qa-a11y-perf.md §5`) with an index Markdown or contact sheets noting what each frame verifies (never place screenshots in `assets/`).
3. **Placeholder audit:** inspect `docs/redesign/placeholders.md` and run repo-wide search (`placeholder`, `TODO`, `FIXME`, `lorem`, `chayanne.png`, old `wip-landing-page`) across `_layouts/`, `_includes/`, `_projects/`, `_data/`, and `assets/`.
   - Confirm every temporary asset (`H-01` console photos, `H-02` ES screenshots, `T-01` team portraits, temporary game covers) has been replaced by final owner/approved assets, **or** holds an explicit owner waiver documented in both `docs/redesign/placeholders.md` and `../10-decisions.md`.
   - Fail `TR-I5` until `docs/redesign/placeholders.md` has 0 unwaived entries (`../05-assets.md §5`).
4. **Update root `README.md` and `docs/*-walkthrough.md`:**
   - Rewrite root `README.md` to reflect the v2 directory layout (`_data/news.yml`, `_data/jams.yml`, `_data/nav.yml`, `_data/assets.yml`, `_data/trophies.yml`, `_projects/` `ref` schema, `assets/img/`, `assets/css/`, `assets/js/`, `tools/` checks, Docker & `npm run` commands, and v2 architecture overview).
   - Update `docs/jekyll-walkthrough.md` and `docs/localization-walkthrough.md` (either update with v2 structures—`base.html`/`library.html`/`game.html`, `ref`-based EN/ES pairing, namespaced `_data/i18n/{en,es}.yml`—or mark legacy v1 sections clearly superseded and point to `docs/redesign/09-maintenance.md`, fixing stale typos like `/es/proyects` and missing paths).
5. **Changelog entry:** update `docs/redesign/09-maintenance.md §11` (`v0.4.0` row with release date and final summary), add a `v0.4.0` entry to `../10-decisions.md` ("Change log of this plan"), and update `docs/redesign/README.md` status board to Wave 3 ready for cutover.

**Files (owns).** `docs/redesign/09-maintenance.md`, `docs/redesign/placeholders.md` (verify/update), `docs/redesign/screenshots/v0.4.0/**`, `README.md`, `docs/jekyll-walkthrough.md`, `docs/localization-walkthrough.md`, `../10-decisions.md` (changelog entry). _Reads:_ `../04-technical-architecture.md`, `../05-assets.md §5`, `../06-backlog.md`, `../08-qa-a11y-perf.md §5`, `tools/README.md`.

**Acceptance.**

- [ ] `docs/redesign/09-maintenance.md` is complete and accurate against the implemented `redesign` files and `tools/` scripts.
- [ ] `docs/redesign/screenshots/v0.4.0/` contains annotated screenshots covering every shipped page, all 3 themes, and Tiers 0/1/2 (zero screenshots added inside `assets/`).
- [ ] `docs/redesign/placeholders.md` is empty or contains 100 % owner-waived entries with matching `10-decisions.md` notes, and repo scan finds 0 unwaived placeholders.
- [ ] `README.md`, `docs/jekyll-walkthrough.md`, `docs/localization-walkthrough.md`, and the changelog entry match the v0.4.0 architecture with no broken file links.

**Fallback / a11y notes.** N/A (documentation & asset audit; screenshot set verifies Tier 0/1/2 and `night`/`dmg`/`day` visual parity).

**Out of scope.** Creating missing artwork or replacing placeholders directly (request owner/L6 assets); editing application CSS/JS/Liquid code.

**Handoff.** Provide clean placeholder audit, `09-maintenance.md`, and `v0.4.0` screenshot index as required prerequisites to `TR-I7`.

---

### TR-I6 — Analytics events + consent handling

- **Priority:** P0 | **Size:** S | **Wave:** 3 | **Lane:** L1 | **Depends:** A5, D-09 (default applies if unanswered) | **Closes:** F-20
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Replace unconditional render-blocking Google Analytics with privacy-respecting, idle/consent-deferred analytics supporting the owner's `D-09` decision, firing the five redesigned product events with zero PII.

**Context.** `_includes/analytics.html` currently loads `gtag.js` unconditionally in `<head>` (`F-20`), violating `../04-technical-architecture.md §9` (0 third-party requests on first paint) and `§11`. Decision `D-09` (`../10-decisions.md`) is now **decided**: keep GA4 with an in-brand user consent/acknowledge banner, loaded non-blocking after `load` so first paint stays at 0 third-party requests for `TR-I3`.

**Do.**

1. Implement `D-09` (`GA4 + in-brand consent/acknowledge banner`) cleanly abstracted behind `assets/js/core/analytics.js` + `_includes/analytics.html`:
   - Remove eager `<script async src="https://www.googletagmanager.com/...">` from `<head>` (`_includes/analytics.html` outputs only `<meta name="tr-ga-id" content="{{ site.google_analytics }}">` when configured).
   - Show a non-blocking, in-brand pixel `.tr-panel` consent/acknowledge bar at the bottom of the screen (EN/ES strings via `_data/i18n/{en,es}.yml` under `analytics.*`, clear Accept / Decline buttons, reachable by keyboard, `role="region"` with `aria-label`, never obscuring primary hero CTAs or blocking scrolling). Store choice (`'granted'|'denied'`) in `tr.settings.v1` or `tr.consent.v1`.
   - Inject `gtag.js` **after** `window` `load` + `requestIdleCallback` (with Consent Mode v2 denied by default until acknowledged, `anonymize_ip: true`, `allow_google_signals: false`, `allow_ad_personalization_signals: false`) so first paint has 0 third-party requests.
2. Implement event tracking in `assets/js/core/analytics.js` listening to contract `CustomEvent`s (`../04-technical-architecture.md §4.3`) and outbound hooks (`TR-G6`) — **strictly zero PII** (no user IDs, no personal text, no full query strings, no `localStorage` dump):
   - `itch_click`: triggered on `[data-outbound="itch"]` clicks (props: `game_slug`, `surface`: `'hero'|'carousel'|'library'|'game'|'footer'`).
   - `fx_tier`: triggered on `tr:fxready` / `tr:fxfail` (props: `tier`: `0..3`, `source`: `'auto'|'user'|'governor'`).
   - `theme_change`: triggered on `tr:settings` when resolved theme changes after initial load (props: `theme`: `'night'|'dmg'|'day'`).
   - `trophy`: triggered on `tr:trophy` (props: `trophy_id`).
   - `game_select`: triggered on `tr:select` (props: `game_slug`, `input`: `'pointer'|'key'|'pad'`).
3. Update Options dialog **"What's stored"** documentation (coordinate with `TR-A6` / L2 via `_data/i18n/{en,es}.yml` keys in `options.*` / `analytics.*`): list every local key (`tr.settings.v1`, `tr.profile.v1`, `sessionStorage tr.boot.seen`, consent status if Option A), clarify that local gameplay data stays in the browser, explain what aggregate events are sent (only when consented/enabled), and verify Options → `"Reset local data"` also clears/resets consent and stops further GA hits.
4. Test with Network throttling and offline/blocked third-party domains: verify 0 third-party requests before `load` + `requestIdleCallback`, 0 errors if analytics script is blocked by an ad blocker, and `check:i18n` passes for all new banner/Options strings.

**Files (owns).** `_includes/analytics.html`, `assets/js/core/analytics.js` (create/modify), `assets/css/components/consent-banner.css` (create if Option A banner used), `_data/assets.yml` (append CSS/JS entry), `_data/i18n/{en,es}.yml` (`analytics.*` namespace). _Reads / coordinates with L2:_ `assets/js/core/settings.js`, `_includes/components/settings-dialog.html` (`TR-A6`), `TR-G6`, `../10-decisions.md` (`D-09`), `../04-technical-architecture.md §4.3, §9, §11`.

**Acceptance.**

- [ ] First paint triggers **0 third-party requests** across all pages (verified in Network tab and `test:lh` even with analytics configured).
- [ ] Analytics behavior aligns cleanly with `D-09` owner decision (Option A in-brand consent banner gating GA4, or Option B GoatCounter/Plausible deferred to idle).
- [ ] All 5 events (`itch_click`, `fx_tier`, `theme_change`, `trophy`, `game_select`) fire reliably with sanitized non-PII payloads once analytics is active.
- [ ] Blocking `googletagmanager.com` (or chosen provider) causes zero console errors or unhandled rejections.
- [ ] Options → "What's stored" accurately lists all local storage keys and analytics consent state in EN and ES, and `"Reset local data"` clears/resets consent.

**Fallback / a11y notes.** With JS off (`Tier 0`), no analytics script or consent banner runs (full privacy, zero layout shift). Any consent banner uses native `<button>` controls, ≥ 44 px touch targets, WCAG AA contrast across all 3 themes, and never traps focus.

**Out of scope.** Rewriting `settings.js` or `trophies.js` core logic; adding behavioral profiling, cookies outside chosen analytics provider, or newsletter forms (`D-08`).

**Handoff.** Confirm zero first-paint third-party requests to `TR-I3` (`perf`) and confirm clean `_includes/analytics.html` integration to `TR-I7` cutover; document `D-09` final status in `../10-decisions.md`.

---

### TR-I7 — Cutover: remove legacy files, redirects check, release PR

- **Priority:** P0 | **Size:** S | **Wave:** 3 | **Lane:** L8 | **Depends:** I2, I3, I5, I6 | **Closes:** F-12, F-15, F-17
- **Status:** review <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Remove all legacy v0.3.x stylesheets, scripts, includes, and unoptimised duplicate assets on `redesign`, confirm all legacy URLs and `CNAME` remain intact, pass every automated and manual gate, merge the release PR to `main`, and tag `v0.4.0`.

**Context.** Per `D-01` (`../10-decisions.md`), live `main` has remained untouched while all work progressed on `redesign`. A single verified cutover closes `F-12`, `F-15`, `F-17` cleanly with a zero-downtime rollback path.

**Do.**

1. **Verify prerequisites:** confirm `TR-I2`, `TR-I3`, `TR-I5`, and (if required for zero-third-party-requests budget) `TR-I6` are `done`, all P0 issues in `../06-backlog.md` are `done`, and 0 `S0`/`S1` bugs remain open across any `WS-*.md`.
2. **Audit and delete legacy v1 files** (run `rg` across `_layouts/`, `_includes/`, `_projects/`, `_data/`, root pages, `manifest.webmanifest` first to confirm zero remaining references):
   - Legacy root CSS/JS: `style.css`, `main.js`.
   - Legacy includes replaced by `_includes/components/*` and `_includes/home/*`: `_includes/lamps.html`, `_includes/home_categories.html`, `_includes/projects_grid.html`, `_includes/nav.html`, `_includes/footer.html`, `_includes/social_links.html`, `_includes/team.html`, `_includes/collaborations.html`.
   - Legacy layouts replaced by `base.html`, `library.html`, `game.html` (`../04-technical-architecture.md §3`): `_layouts/default.html`, `_layouts/projects.html`, `_layouts/project.html`.
   - Legacy data/unoptimised root assets: `_data/categories.yml`, `assets/logo/` duplicates, and superseded raw root files (`assets/tamal-rosita-logo.png`, `assets/tamal-rosita_logo_nowords.png`, `assets/console-gameboy.png`, `assets/console-n64.png`, `assets/godot-icon.png`, `assets/vrm-icon.png`, `assets/chayanne.png`, and legacy root `assets/*.png` covers once all `_projects/` point to `assets/img/covers/`).
3. **Verify all legacy URLs still resolve (`D-14`)** in `_site/`:
   - `/` and `/es/`
   - `/projects/` and `/es/projects/`
   - `/about` and `/es/about` (verify exact permalink match vs trailing-slash behavior)
   - `/projects/naia/` and `/es/projects/naia/`
   - `/projects/el-tesoro-de-boturini/` and `/es/projects/el-tesoro-de-boturini/`
   - `/projects/super-penguin-rescue-64/` and `/es/projects/super-penguin-rescue-64/`
   - `/projects/dani-mi-verdad-e0/` and `/es/projects/dani-mi-verdad-e0/`
   - `/manifest.webmanifest`
   - Only add `jekyll-redirect-from` (`redirect_from` front matter, verified in `github-pages` gem whitelist) if an old URL could not be kept directly.
4. **Verify `CNAME` and build hygiene:**
   - Run `git diff main -- CNAME` → must be empty (`tamalrosita.com` untouched).
   - Inspect built `_site/` tree: confirm zero `.kra`, `.psd`, `.aseprite`, `_source/`, `tools/`, `docs/`, `node_modules/`, `package*.json` files exist in `_site/`.
5. **Run the complete verification suite** on the final cutover commit:
   - `npm run build:site`
   - `npm run lint:links`
   - `npm run check:assets`
   - `npm run check:i18n`
   - `npm run check:games`
   - `npm run test:a11y`
   - `npm run test:lh`
   - `npm run test:visual`
   - `node tools/backlog-stats.mjs`
6. **Tag pre-cutover `main` & open Release PR (`redesign` → `main`):**
   - Tag current `main` (e.g., `v0.3.2-pre-redesign`) for clean reference.
   - Open PR titled `Release v0.4.0 — Night Arcade Website Redesign` containing: full verification checklist (pasted command results, links to `docs/redesign/results/fallbacks-*.md`, `a11y-*.md`, `perf-*.md`, `compat-*.md`, clean `placeholders.md`, `screenshots/v0.4.0/`), list of deleted legacy files, URL parity check, and the **Rollback plan**:
     ```bash
     # If critical regression appears on tamalrosita.com after merge:
     git checkout main && git pull
     git revert -m 1 <merge-commit-sha>   # or revert single commit if squash-merged
     git push origin main                 # GitHub Pages auto-rebuilds v0.3.x in ~1-2 min
     # Tag hotfix/rollback note and log S0 incident before re-attempting cutover
     ```
7. **Merge, live smoke check & tag `v0.4.0`:** after owner/reviewer approves and merges PR to `main`, wait for GitHub Pages deploy, verify HTTP 200 on `https://tamalrosita.com/` and all listed legacy + new URLs (`/console/`, `/404.html`, `/feed.xml`, `/sitemap.xml`), verify 0 console errors and `CNAME` active, then push annotated tag `git tag -a v0.4.0 -m "Tamal Rosita v0.4.0 redesign" && git push origin v0.4.0`.

**Files (owns).** Deletions of legacy files listed in Step 2; `redirect_from` additions only if required; `docs/redesign/06-backlog.md` final `done` status sweep; git tag `v0.4.0`. _Reads:_ `CNAME`, `_config.yml`, `docs/redesign/results/*`, `docs/redesign/placeholders.md`.

**Acceptance.**

- [ ] All legacy `style.css`, `main.js`, old `_includes/*`, old `_layouts/*`, `_data/categories.yml`, and unoptimised duplicate `assets/` files are deleted with 0 dangling references.
- [ ] Every legacy URL listed in Step 3 plus new v0.4.0 URLs (`/console/`, `/404.html`, `/feed.xml`) returns HTTP 200 (or valid redirect) in `_site/` and on live `tamalrosita.com`.
- [ ] `CNAME` (`tamalrosita.com`) is completely unchanged (`git diff main -- CNAME` empty).
- [ ] All 9 automated checks (`build:site`, `lint:links`, `check:assets`, `check:i18n`, `check:games`, `test:a11y`, `test:lh`, `test:visual`, `backlog-stats.mjs`) pass on the final PR commit.
- [ ] Release PR from `redesign` → `main` merged with verified checklist + tested rollback instructions, and `v0.4.0` tag pushed after live smoke verification.

**Fallback / a11y notes.** Final PR check confirms Tier 0 (`?fx=0`), Tier 1, Tier 2, all 3 themes, and WCAG 2.2 AA gates remain green on the exact merged commit.

**Out of scope.** Last-minute feature additions or styling tweaks on the cutover PR; deleting `_source/` source masters.

**Handoff.** Hand off `v0.4.0` release timestamp, merge SHA, and live baseline snapshot to `TR-I8` for the 2-week post-launch review.

---

### TR-I8 — Post-launch review (2 weeks)

- **Priority:** P2 | **Size:** S | **Wave:** – | **Lane:** L8 | **Depends:** I7 | **Closes:** –
- **Status:** todo <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Measure real-world engagement, performance, rendering tier distribution, and site health 14 days after `v0.4.0` launch, compare against pre-launch baselines and UX targets, and prioritise follow-up improvements.

**Context.** Redesign goals (`../02-ux-strategy-and-ia.md §1, §9`) rely on comparing live telemetry after `v0.4.0` (`TR-I7`) against the 90-day baseline in `../01-audit.md §4` to validate engagement gains and verify WebGL FX isn't forcing users onto fallback tiers.

**Do.**

1. Wait ~14 days post-`v0.4.0` launch (`TR-I7`), then pull 14-day metrics from GA4 (or chosen `D-09` analytics provider), CrUX / PageSpeed Insights, and Google Search Console:
   - Compare engagement metrics against `../01-audit.md §4` baseline and `../02-ux-strategy-and-ia.md §9` targets: average engagement time per session (`+50 %`), pages/session (`+40 %`), returning-user rate (`+25 %`), `itch_click` outbound CTR (`+60 %`), mobile p75 LCP (`≤ 2.0 s`), and Lighthouse Accessibility (`≥ 95`).
2. Inspect **FX tier & preference distributions**:
   - Aggregate `fx_tier` events (`0 / 1 / 2 / 3`) split by `source` (`auto`, `user`, `governor`). Flag if `governor` downgrades or manual `fx=0/1` switches exceed ~15 % of Tier 2+ sessions (signals shader/bundle weight is too aggressive → prioritise `TR-E10` `esbuild` bundle or shader simplification).
   - Inspect `theme_change`, `trophy`, `game_select`, and `itch_click` breakdowns (top clicked games, EN vs ES traffic split).
3. Inspect **error, crawl & indexing logs**:
   - Check Search Console / server 404 logs for missed legacy paths, broken `hreflang` warnings, or unindexed `/console/` and `/projects/*` pages (add `redirect_from` if any real inbound URL 404s).
   - Run a fresh `npm run lint:links` and `test:lh` spot check on live `https://tamalrosita.com/` to confirm zero post-launch drift.
4. Write `docs/redesign/results/post-launch-2w-<date>.md` containing comparison tables, key insights, and a prioritized follow-up backlog (e.g., enabling `TR-E10` tree-shaken FX bundle, `TR-F2b` pixel mascot, `TR-H5` press kit, or UX/copy tweaks).

**Files (owns).** `docs/redesign/results/post-launch-2w-<date>.md` (create), follow-up entries in `../06-backlog.md` (append/propose only with owner approval). _Reads:_ `../01-audit.md §4`, `../02-ux-strategy-and-ia.md §9`, `docs/redesign/results/perf-*.md`, `../10-decisions.md`.

**Acceptance.**

- [ ] `docs/redesign/results/post-launch-2w-<date>.md` compares 14-day live metrics side-by-side against `../01-audit.md §4` baseline and `../02-ux-strategy-and-ia.md §9` targets.
- [ ] `fx_tier` distribution (including `governor` downgrade rate) and top `itch_click` / `theme_change` insights are documented.
- [ ] Search Console / 404 / indexing findings are reviewed and any missed URLs or regressions are queued as prioritized follow-up issues.

**Fallback / a11y notes.** Uses aggregate telemetry (respecting `D-09` consent) to verify Tier 0/1 mobile users aren't suffering degraded LCP and that real users aren't forced to disable effects for comfort/performance.

**Out of scope.** Unapproved architecture changes or direct hotfixes without creating tracked issues.

**Handoff.** Present `docs/redesign/results/post-launch-2w-<date>.md` and prioritized follow-up backlog to project owner for `v0.5.0` planning (see `../11-v04-to-v10-roadmap.md`).

---

## Bugs

- [x] S1 — `test:lh` (`TR-I6`): Eager `https://www.googletagmanager.com/gtag/js?id=G-JF510QX21V` (~185 KB transfer) in `_includes/analytics.html` causes `thirdPartyCount=1 > 0` across all 10 mobile/desktop audits and pushes `/about`, `/console/`, and `/projects/naia/` over the `250 KB` (`256,000 B`) first-load transfer budget — repro: `npm --prefix tools run test:lh` on `redesign` (`72d20db`) — found by QA (`TR-I1`) 2026-12-13. **Fixed 2026-12-24 (`TR-I6`):** `thirdPartyCount=0` across all 10 mobile/desktop Lighthouse runs; `/about`, `/console/`, and `/projects/naia/` now under 250 KB mobile.
- [ ] S2 — `test:lh` (`TR-I3`): First-load transfer exceeds `256,000 B` on `/` (`371 KB` mobile / `410 KB` desktop), `/projects/` (`291 KB` / `275 KB`), and desktop `/console/` (`257.6 KB`), and simulated Slow-4G mobile LCP is `2340–3171 ms` (`> 2000 ms`, all routes score `perf >= 90`, `a11y = 100`, `CLS <= 0.011`, desktop LCP `615–917 ms`) — see `docs/redesign/results/perf-2026-12-24.md`.
