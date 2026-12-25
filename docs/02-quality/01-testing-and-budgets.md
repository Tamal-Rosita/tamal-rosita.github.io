# 01 — Testing, Accessibility & Performance Budgets

> **Living QA reference (`v0.4.0`).** Every script below lives in `tools/` (Node 20+) and is excluded from `_site/`.

---

## 1. Full Verification Command Suite

Install tool dependencies once (`cd tools && npm install && cd ..`), then run:

```bash
# 1. Build static site into a clean temporary folder
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/tr-verify-site

# 2. Unit test suites (core settings/tiers, WebGL shaders/governor, WebAudio SFX, trophies, gamepad, analytics)
node tools/test-core.mjs
node tools/test-fx.mjs
node tools/test-sfx.mjs
node tools/test-trophies.mjs
node tools/test-gamepad.mjs
node tools/test-wave3.mjs

# 3. Static & content gates (WCAG palette contrast, image manifest, EN/ES i18n, 15-game schema, assets, links)
node tools/contrast.mjs
node tools/optimize-images.mjs --check
node tools/check-i18n.mjs
node tools/validate-games.mjs
node tools/check-assets.mjs --site-dir /tmp/tr-verify-site
node tools/check-links.mjs --dir /tmp/tr-verify-site

# 4. Headless browser gates (axe WCAG 2.2 AA, Lighthouse mobile+desktop, Playwright visual captures)
node tools/test-a11y.mjs --dir /tmp/tr-verify-site
node tools/test-lh.mjs --dir /tmp/tr-verify-site --runs 3 --form-factor both
node tools/test-visual.mjs --dir /tmp/tr-verify-site
```

---

## 2. Enforced Asset & Bundle Ceilings

| Budget                                                             |                                        Limit | Enforced By                                      |
| ------------------------------------------------------------------ | -------------------------------------------: | ------------------------------------------------ |
| Inline pre-paint boot script (`_includes/head-boot.html`)          |                                  `< 1,024 B` | `tools/test-core.mjs`                            |
| WebAudio synth module (`assets/js/core/sfx.js`)                    |             `≤ 3,072 B` raw / `< 1,536 B` gz | `tools/test-sfx.mjs`                             |
| Vendored `three.js` (`assets/vendor/three/*.js`)                   |   `≤ 200 KB` combined gz (`190.4 KB` actual) | `tools/test-fx.mjs` & `check-assets.mjs`         |
| Individual static raster image (`assets/img/**`, non-GIF)          | `≤ 250 KB` (`60 KB` target outside OG cards) | `tools/optimize-images.mjs` & `check-assets.mjs` |
| Video & animated `.gif` gameplay clips (`assets/video/**`, `.gif`) |                                   `≤ 600 KB` | `tools/optimize-images.mjs` & `check-assets.mjs` |
| Press kit archive (`assets/downloads/*.zip`)                       |                                     `≤ 5 MB` | `tools/check-assets.mjs`                         |
| Raw editable masters (`.kra`, `.psd`, `.aseprite`) in `assets/`    |  `0` files allowed (must stay in `_source/`) | `tools/check-assets.mjs`                         |
| First-paint third-party network requests                           |                                 `0` requests | `tools/test-lh.mjs`                              |
| WCAG 2.2 AA automated axe violations (`night`, `dmg`, `day`)       |                               `0` violations | `tools/test-a11y.mjs`                            |

---

## 3. Performance Baseline (`v0.4.0`) & `95/100` Mobile Goal

- **Current `v0.4.0` Scores:** Accessibility = **`100/100`** on all routes; Desktop Performance = **`97–100/100`** (`LCP 615–917 ms`); Mobile Performance = **`90–97/100`** (`0` third-party requests, `CLS <= 0.011`).
- **Target Goal:** Achieve **≥ `95/100` Mobile Performance** and **≤ `250 KB` (`256,000 B`)** first-load transfer across **every** route (including `/` and `/projects/`). The concrete byte-reduction plan lives in [../03-planning/01-roadmap-v0.4-to-v1.0.md](../03-planning/01-roadmap-v0.4-to-v1.0.md#3-mobile-performance-goal-95100--250-kb-transfer-budget).

---

## 4. Cross-Device & Browser QA Status (`WIP`)

- **Automated & Emulated:** Desktop Chromium (Tier 0–3, WebGL2 SwiftShader, context-loss recovery) and Moto G Power Lighthouse passes are **PASS**.
- **Real-Device Informal Pass:** Tested on real **iOS** and **Android** devices using **Chromium** and **Firefox** — layout, touch targets, themes, and navigation look good.
- **Pending Formal Sign-Off (`wip`):** Structured checklist run across macOS Safari 17+, iOS Safari (`100svh`, `<dialog>`, WebAudio unlock), desktop Firefox, and Samsung Internet (force-dark check) tracked for `v0.7.0` in [../03-planning/01-roadmap-v0.4-to-v1.0.md](../03-planning/01-roadmap-v0.4-to-v1.0.md) (historical matrix in [../99-archive/v0.4-redesign/results/compat-2026-12-24.md](../99-archive/v0.4-redesign/results/compat-2026-12-24.md)).
