# 01 — Roadmap: `v0.4.0` → `v1.0.0`

> **Active studio website plan (`2026-12-25`).** Tracks our immediate next priorities after the `v0.4.0` Night Arcade redesign cutover up to the stable `v1.0.0` release.

---

## 1. Phased Milestone Sequence (`v0.4.0` → `v1.0.0`)

| Release               | Status                      | Focus                                                       | Key Deliverables                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | --------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`v0.4.0`**          | **Ready on `redesign`**     | **Night Arcade Redesign & Repo Hygiene**                    | 3 themes (`night`, `dmg`, `day`), Tier `0–3` WebGL2, social-first Hero, dedicated EN/ES pages for all 15 games with upper-middle itch.io CTA, Hero-matched Nano Banana dark OG cards, ~140 unused/duplicate files pruned, clean `docs/` hierarchy                                                                                                                                           |
| **`v0.5.0`**          | **NEXT UP (`#1` Priority)** | **2D & 3D Multi-Media / Cartridge Redesign + Brand Assets** | Execute [02-cartridge-redesign.md](02-cartridge-redesign.md) (cartridges, CDs, cassettes, floppy disks, vinyl + custom `.glb` support for _El Tesoro de Boturini_), integrate **David Astronomo's** minimalist black/white transparent press-kit logos & **Sakbe Corona's** master mascot exports ([03-artist-briefs.md](03-artist-briefs.md)), run `v0.4.0` 14-day post-launch review (§4) |
| **`v0.6.0`**          | Planned                     | **`95/100` Mobile Performance & `≤ 250 KB` Budget**         | Route-scoped & minified CSS, AVIF mascot variants, strict below-the-fold lazy loading, optional `esbuild` tree-shaken `three.js` FX bundle (§3)                                                                                                                                                                                                                                             |
| **`v0.7.0`**          | Planned (`wip`)             | **Formal Cross-Device QA & Rich Game Pages**                | Formal real-device sign-off (macOS/iOS Safari, desktop Firefox, Samsung Internet, low-end Android), replace remaining itch thumbnails with high-res original covers, add custom per-game screenshots & art (retiring _"Come back soon for more"_ banners)                                                                                                                                   |
| **`v0.8.0`–`v0.9.0`** | Planned                     | **Tamal Station Showcase & PR Automation**                  | Expanded `/console/` build photos & EmulationStation theme download release, refreshed `tamal-rosita-press-kit.zip` with new monochrome logos & screenshots, lightweight GitHub Actions PR checks (`check-links`, `check-i18n`, `validate-games`, `test-a11y`)                                                                                                                              |
| **`v1.0.0`**          | Target Stable               | **Public Stable Release**                                   | `≥ 95/100` mobile & desktop Lighthouse across all routes, `100/100` A11y, bespoke 2D/3D cartridges, complete press kit & mascot masters, full 15-game custom pages, verified live telemetry & Search Console health                                                                                                                                                                         |

---

## 2. Immediate Next Step (`v0.5.0`): Cartridge Redesign & Artist Briefs

1. **2D & 3D Cartridge Visual Upgrade (Engineering & Art Direction):**
   - Full technical & visual spec is ready in **[02-cartridge-redesign.md](02-cartridge-redesign.md)** — review the 3 quick owner choices at the bottom of that file (`trPx = 2` desktop 3D sharpness, CSS vs PNG-8 2D shells, Daylight shell tone) to kick off implementation immediately.
2. **Parallel Studio Artist Requests:**
   - **David Astronomo:** Minimalist monochrome (`#000000` black & `#FFFFFF` white) transparent vector/PNG Tamal Rosita logos for press kits, game boot screens, hardware silkscreen, festival credits, and merch — full brief in **[03-artist-briefs.md §1](03-artist-briefs.md)**.
   - **Sakbe Corona:** Layered `2048×2048` straight-alpha tamal mascot master + optional `32×32`/`64×64` pixel companion sprite — full brief in **[03-artist-briefs.md §2](03-artist-briefs.md)**.

---

## 3. Mobile Performance Goal: `95/100` & `≤ 250 KB` Transfer Budget (`v0.6.0`)

### Current `v0.4.0` Mobile Baseline vs. Target

| Route             | `v0.4.0` Mobile Perf | `v0.4.0` First-Load Transfer | `v0.4.0` Slow-4G LCP | Target (`v0.6.0`)                             |
| ----------------- | -------------------: | ---------------------------: | -------------------: | --------------------------------------------- |
| `/`               |           `90 / 100` |                     `371 KB` |             `3.17 s` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/projects/`      |           `95 / 100` |                     `291 KB` |             `2.64 s` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/console/`       |           `92 / 100` |                     `226 KB` |            `~2.50 s` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/projects/naia/` |           `95 / 100` |                     `240 KB` |             `2.79 s` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/about`          |           `97 / 100` |                     `183 KB` |             `2.34 s` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |

### Concrete Action Plan (`~130–160 KB` First-Load Savings on `/`)

1. **Scope page-specific CSS (`~25–35 KB` saved):** Load route stylesheets (`about.css`, `console.css`, `library.css`, `game.css`, `press.css`, `404.css`, `lightbox.css`, `player-select.css`) only on the layouts that use them instead of globally.
2. **Concatenate & minify core CSS (`~15–25 KB` + eliminates ~25 Slow-4G HTTP waterfalls):** Add a zero-CI local bundler (`tools/build-css.mjs`, committed output) producing a single minified `core.min.css`.
3. **Align Hero `<link rel="preload">` with AVIF (`~12–25 KB` + `-400–700 ms` mobile LCP):** `_includes/home/hero.html` now serves `<source type="image/avif">` (`14 KB` mobile vs `26 KB` WebP); align `<head>` preload so mobile browsers don't fetch both formats, and add AVIF exports for `mascot-tamal-{256,512}`.
4. **Strict below-the-fold lazy loading (`~40–60 KB` saved on first paint):** Keep non-active carousel slides and below-the-fold studio/library cards on `loading="lazy" decoding="async" fetchpriority="low"`.
5. **Optional tree-shaken `three.js` FX bundle (`esbuild`):** Shrinks deferred Tier 2/3 WebGL download from `190.4 KB gz` to `~110–130 KB gz` for faster mobile 3D activation.

---

## 4. `v0.4.0` 14-Day Post-Launch Review & Developer Reminder

Run **14 days after `v0.4.0` merges to `main`** (`https://tamalrosita.com/`):

1. **Engagement & Outbound CTR (GA4 consented traffic):** Compare engagement time, returning visitors, and outbound clicks (**Discord**, **itch.io** Hero vs Carousel vs Game Page upper-middle CTA, **Bluesky**, **Instagram**, **TikTok**) against the `v0.3.x` baseline.
2. **WebGL Tier & Theme Distribution:** Inspect `fx_tier` events (`0..3` + `governor` downgrade rate; flag if `> 15%`) and `theme_change` (`night` / `dmg` / `day`).
3. **Search Console & Real-User Web Vitals:** Check PageSpeed Insights / CrUX p75 LCP & CLS, verify all 30 `/projects/<slug>/` & `/es/projects/<slug>/` pages are indexed, and confirm `0` unexpected 404s.
4. **Live Social Embed Spot-Check:** Test sharing `/`, `/es/`, and 2–3 game URLs on Discord, Bluesky, and WhatsApp.

**Developer Reminder Options (set on merge day):**

- **GitHub Issue + Milestone (Recommended):** Open `[v0.4.0] 14-Day Post-Launch Review` under milestone `v0.5.0` with a due date **T+14 days** and paste the 4 bullets above.
- **Calendar / Discord / Antigravity `/schedule`:** Drop a T+14d team calendar or Discord reminder, or run `/schedule` in Antigravity IDE right after merging `v0.4.0` to `main`.

---

## 5. Completed in `v0.4.0`: Repository Cleanup & `docs/` Reorganization

Executed on `2026-12-25` prior to `v0.4.0` cutover (`464` → `324` files in `assets/`, `0` broken refs):

- Moved `assets/naia.png` → `_source/covers/NAIA.png` and `assets/img/team/_legacy_characters/*` → `_source/legacy/`.
- Removed `32` unused `assets/img/og/*.webp` duplicates, `41` duplicate `assets/img/ui/icons/png/*.png` masks, `11` unused `assets/img/consoles/*` files (keeping `assets/img/console/*` theme screens intact), `27` unused `badges/`/`ribbons/`/9-slice/cursor bitmaps, `10` unused `img/bg/` & `parallax-*` tiles, `16` unused intermediate `brand/` wordmark scales, `docs/concept/wip-landing-page.jpg`, and empty `docs/redesign/teamwork/`.
- Wired `<source type="image/avif">` into `_includes/home/hero.html` so all 4 `hero-static-*.avif` assets are active.
- Reorganized `docs/` into `01-guides/`, `02-quality/`, `03-planning/`, and `99-archive/` with zero duplicate files.
