# 11 — Post-`v0.4.0` Plans & Roadmap to `v1.0.0`

> **Scope:** Actionable plans for repository cleanup, `docs/` reorganization, the `95/100` mobile performance target, mascot format & artist brief (Sakbe Corona), the `v0.4.0` post-launch review (`TR-I8`), and the phased roadmap from **`v0.4.0`** (alpha series; prior live release `v0.3.x`) to **`v1.0.0`**.
> **Updated:** 2026-12-25 · **Branch:** `redesign`

---

## 1. Repository Cleanup & `docs/` Reorganization Plan

Before tagging `v0.5.0`, remove unused legacy assets and reorganize `docs/` so contributors immediately see living developer guides at the top level while historical `v0.4.0` redesign specs move cleanly into an archive.

### 1.1 Unused & Legacy Assets Audit

| Path | Size | Current Status | Planned Action (`v0.5.0`) |
| ---- | ---: | -------------- | ------------------------- |
| `assets/naia.png` | 8 KB | Orphan legacy cover from `v0.3.x`; 0 references in templates/CSS/JS | **Delete** |
| `assets/img/team/_legacy_characters/` | 20 KB | Superseded animated/legacy character sprites isolated by owner | **Move to `_source/legacy/` or delete** |
| `assets/img/og/*.webp` (32 files) | ~1.2 MB | Never requested by Open Graph crawlers (`og:image` serves `.png` exclusively) | **Delete & remove `.webp` emission from `tools/make-og.mjs`** |
| `assets/img/consoles/` (`console-station-*`, `consoles-sheet.*`, `console-{arcade,dmg}.*`) | 44 KB | Unused on `/console/` after moving to real hardware photo + 2×2 mosaic; verify `0` refs in `_includes/` & `styleguide.html` | **Archive unused files to `_source/legacy/` or delete** |
| `assets/img/brand/logo-wordmark-{horiz,stacked}-*` | ~6 KB | Multi-scale variants generated in Wave 1; audit which scales are referenced | **Keep referenced scales (`logo-wordmark.*` + active press/nav variants); prune unused** |
| `assets/img/console/{theme-boot,theme-logo,splash-loading}*` | ~260 KB | EmulationStation theme & loading screens | **KEEP** (per owner request for future Console gallery / press kit) |
| `docs/redesign/teamwork/` | 0 B | Untracked empty directory from multi-agent workflow | **Delete** |
| `docs/concept/wip-landing-page.jpg` | 124 KB | Pre-redesign concept mockup with third-party placeholder photo | **Delete** during `docs/` reorganization |
| `_source/` (`.kra`, `.aseprite`, raw covers, splash `.mp4`) | ~35 MB | Excluded from `_site/` via `_config.yml`; source-of-truth masters | **Keep** (consider Git LFS or external archive only if repo clone speed becomes a concern) |

### 1.2 Proposed `docs/` Hierarchy (Numbered & Tidy)

Move living guides into clean numbered buckets and archive the completed `v0.4.0` planning spec pack so `docs/` stays scannable as the site grows toward `v1.0.0`:

```text
docs/
├── README.md                          # Master documentation index
├── 01-development/
│   ├── 01-local-setup.md              # Ruby/Bundler + Docker Compose quickstart
│   ├── 02-architecture.md             # Liquid, CSS @layer, JS tiers, WebGL2 FX
│   ├── 03-content-and-i18n.md         # Adding games, news, team, EN/ES pairing (supersedes docs/concept/)
│   └── 04-assets-and-media.md         # Covers, portraits, OG cards, mascot & press kit
├── 02-quality/
│   ├── 01-qa-and-testing.md           # Automated suite, real-device matrix (TR-I4)
│   └── 02-performance-budget.md       # 95/100 mobile target & ≤ 250 KB transfer plan
├── 03-planning/
│   ├── 01-roadmap-v0.4-to-v1.0.md     # Milestones, post-launch review (TR-I8)
│   ├── 02-cartridge-redesign.md       # 2D/3D cartridge visual upgrade plan
│   └── 03-mascot-artist-brief.md      # Mascot format strategy & Sakbe Corona brief
└── 99-archive/
    ├── concept/                       # Historical v0.3.x walkthroughs (jekyll/localization)
    └── redesign-v0.4/                 # Completed v0.4.0 specs (01..10, issues/, results/, approvals/, screenshots/)
```

**Execution checklist (dedicated `v0.5.0` hygiene PR):**
1. Run `grep -rn` across `_includes/`, `_layouts/`, `_data/`, `_projects/`, `assets/`, and `styleguide.html` before deleting any asset.
2. Use `git mv` for all `docs/` moves so Git preserves rename history.
3. Update internal doc links in `README.md`, `tools/backlog-stats.mjs` (if backlog path moves), and `docs/README.md`.
4. Verify with `bundle exec jekyll build`, `node tools/check-assets.mjs`, and `node tools/check-links.mjs`.

---

## 2. Mobile Performance Target: `95/100` & `≤ 250 KB` Transfer Budget

### 2.1 Current Baseline (`v0.4.0`) vs. `v0.5.0` Target

| Route | `v0.4.0` Mobile Perf | `v0.4.0` Transfer | `v0.4.0` Slow-4G LCP | `v0.5.0` Goal |
| ----- | -------------------: | ----------------: | -------------------: | ------------- |
| `/` | `90 / 100` | `371 KB` | `3,171 ms` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/projects/` | `95 / 100` | `291 KB` | `2,639 ms` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/console/` | `92 / 100` | `226 KB` | `~2,500 ms` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/projects/naia/` | `95 / 100` | `240 KB` | `2,793 ms` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |
| `/about` | `97 / 100` | `183 KB` | `2,340 ms` | **≥ `95 / 100` · ≤ `250 KB` · LCP ≤ `2.0 s`** |

_(Full baseline measurements live in [results/perf-2026-12-24.md](results/perf-2026-12-24.md). Accessibility is already `100/100`, CLS `≤ 0.011`, and first-paint third-party requests `= 0` across all routes.)_

### 2.2 Optimization Action Plan (Projected `−130` to `−160 KB` on `/`)

1. **Scope page-specific CSS (`~25–35 KB` saved + eliminates Slow-4G request waterfall):**
   - Currently `_data/assets.yml` loads all component & page stylesheets globally. Split route-only CSS (`pages/about.css`, `pages/console.css`, `pages/library.css`, `pages/game.css`, `pages/press.css`, `pages/404.css`, `components/lightbox.css`, `components/player-select.css`) so `/` only downloads styles needed for Home.
2. **Minify & bundle core CSS (`~15–25 KB` transfer + `-300–500 ms` Slow-4G LCP):**
   - Add a local build script (`tools/build-css.mjs`, committed output so GitHub Pages still requires zero CI) that concatenates + minifies the core `@layer` stylesheets into one gzipped `core.min.css` instead of ~25 separate CSS files.
3. **AVIF-first mobile Hero & mascot sizing (`~20–30 KB` + `-400–700 ms` LCP):**
   - On mobile (`< 768px`), `hero-static-540x960.avif` (`14 KB`) is nearly half the size of `hero-static-540x960.webp` (`26 KB`). Remove the forced `.webp` `<link rel="preload">` mismatch or align preload with the chosen `<picture>` source; ship AVIF variants for `mascot-tamal-{256,512}`.
4. **Strict below-the-fold lazy loading (`~40–60 KB` saved on first paint):**
   - Verify off-screen carousel covers on `/` (slides 2–N), `/projects/` cards beyond the first row, and `studio-duo` cards use `loading="lazy" decoding="async" fetchpriority="low"` so the browser prioritizes the Hero LCP asset first.
5. **Font preload discipline (`~10–15 KB`):**
   - Confirm only the 2 critical `latin` WOFF2 files preload (`_data/assets.yml`) and verify `Press Start 2P` + `Jersey 15` aren't blocking text paint longer than `font-display: swap` allows.
6. **Optional `TR-E10` (`esbuild` tree-shaken `three.js` bundle):**
   - Doesn't affect Tier 0/1 transfer, but trims Tier 2/3 FX download from `190.4 KB gz` down to `~110–130 KB gz` for snappier WebGL activation on mobile.

---

## 3. Mascot Format Strategy & Artist Brief (for Sakbe Corona)

### 3.1 Why the Mascot Format Matters

Right now the tamal mascot (`assets/img/brand/mascot-tamal-{256,512,1024}.{png,webp}`) is used in **five very different contexts**, and the source format directly affects visual quality across all of them:

1. **WebGL2 GPU Texture vs. DOM Fallback:** In Tier 0/1, the browser renders `<picture>` (`webp`/`png`). In Tier 2/3 (`assets/js/fx/scenes/mascot.js`), the mascot is uploaded as a **WebGL2 billboard texture** composited over the animated starfield, horizon grid, and CRT scanlines. Any semi-transparent fringe or pre-matted background color causes visible dark/white halos during GPU mipmapping and CRT post-processing.
2. **Three-Theme Contrast (`Night Arcade`, `Game Boy DMG`, `Daylight`):** The painted tamal pops naturally on deep purple (`Night Arcade`), can lose edge definition against warm paper (`Daylight`), and must stay recognizable in 4-shade olive monochrome (`DMG`). Having clean separated layers lets us tune subtle outlines or rim contrast per theme without re-painting the whole mascot.
3. **Scale Range (`16×16` favicon → `320px` Hero → `1200×630` OG Card → `512×512` App Icon):** Detailed painterly art looks great at `256–512 px` on the Hero and Discord OG cards, but turns muddy when downscaled to `16×16` or `32×32` browser favicons. That is why a crisp simplified/pixel mark (`TR-F2b`) complements a high-res painted Hero master.
4. **Future Interactive Polish:** Separating the mascot from any baked shadow/steam allows clean CSS/WebGL glow, dynamic steam particles, and optional boop/click reaction frames (`TR-G3`).

### 3.2 Artist Brief & Checklist for Sakbe Corona

When reviewing the mascot with **Sakbe Corona**, request the following deliverables (and confirm decision `D-02b`):

- [ ] **1. High-Res Layered Master File (`.kra`, `.psd`, or `.clip`):**
  - Square canvas **`2048×2048 px`** (sRGB, 300 DPI) with ~10% transparent safe padding around the silhouette so nothing clips on circular/rounded icon crops.
  - Separate layers for: **(a) lineart**, **(b) flat base colors**, **(c) painterly shading/highlights**, and **(d) optional plate/drop shadow** (kept on its own toggleable layer so WebGL doesn't inherit a baked dark halo).
- [ ] **2. Clean Straight-Alpha PNG Master (`2048×2048`):**
  - Transparent background with zero stray brush specks or semi-transparent outer halo (critical for clean WebGL2 textures & Daylight theme edges).
- [ ] **3. Art Direction Call (`D-02b`):**
  - **Option A (Recommended Hybrid):** Keep the **hand-painted mascot** as the signature Hero & OG centerpiece, and create a matching **crisp pixel-art companion sprite (`32×32` and `64×64`, `.aseprite` / PNG)** for favicons, Game Boy DMG mode, loading badges, and stickers (`TR-F2b`).
  - **Option B (Painted Only):** Keep the painted mascot everywhere and close `TR-F2b` as `won't-do`.
- [ ] **4. Daylight Edge Contrast Check:**
  - Confirm whether a subtle dark-plum outer stroke (`#150E28`) or soft rim shadow is approved for `Daylight` mode so the corn husk stays crisp against `#F5EFE6` cream.
- [ ] **5. Optional Reaction Variants (Stretch for `v0.6.0`):**
  - 1–2 quick expression swaps (e.g., happy/blush "boop" face on click, dizzy/sweatdrop face for the `404` page) using the exact same canvas alignment.

---

## 4. `v0.4.0` Post-Launch Review (`TR-I8`) & Developer Reminder

### 4.1 14-Day Post-Launch Review Plan

Run **14 days after `v0.4.0` is live on `https://tamalrosita.com/`** (`main` merge) and save the findings to `docs/redesign/results/post-launch-2w-<YYYY-MM-DD>.md`:

1. **Engagement & Outbound Links (GA4 — consented traffic):**
   - Compare 14-day average engagement time, pages/session, and returning-user rate against the `v0.3.x` baseline (`01-audit.md §4`).
   - Check top outbound clicks: **Discord invite**, **itch.io** (Hero vs. Carousel vs. Library vs. Game pages), **Bluesky**, **Instagram**, and **TikTok**.
2. **FX Tier & Theme Telemetry (`fx_tier`, `theme_change`, `game_select`):**
   - Verify how many visitors run Tier `0 / 1 / 2 / 3` and flag if `governor` downgrades or manual `fx=0/1` switches exceed `15%` of Tier 2+ sessions.
   - Check Night / DMG / Day usage and EN vs. ES traffic split.
3. **Real-User Speed & Crawl Health:**
   - Check **PageSpeed Insights / CrUX** for real mobile p75 LCP and CLS.
   - Check **Google Search Console** for 404s on legacy `v0.3.x` URLs, `hreflang` errors, and indexing of `/console/`, `/news/`, `/press/`, and `/projects/*`.
4. **Live Link Embed Spot-Check:**
   - Share `https://tamalrosita.com/`, `https://tamalrosita.com/es/`, and a game URL (`/projects/naia/`) in a private Discord channel and Bluesky draft to confirm crisp `1200×630` cards, `#E78889` pink accent stripe, and favicon rendering.

### 4.2 Suggested Developer Reminder Setup

Pick whichever fits the team's habit best when merging `v0.4.0` to `main`:

- **Option A — GitHub Issue + Milestone (Recommended for the whole team):** Immediately after merging `redesign` → `main`, open an issue titled **`[v0.4.0] 14-Day Post-Launch Review (TR-I8)`** under milestone `v0.5.0`, set a due date **T+14 days**, and paste the 4-item checklist from §4.1.
- **Option B — Calendar / Discord Reminder:** Add a 30-minute team calendar event (or Discord bot reminder in your dev channel) 14 days after cutover linking to this section.
- **Option C — Antigravity `/schedule`:** Once `v0.4.0` is live on `main`, you can use `/schedule` in Antigravity IDE to trigger a reminder prompt automatically 14 days later.

---

## 5. Phased Roadmap: `v0.4.0` → `v1.0.0`

| Release | Theme / Focus | Key Deliverables | Exit Criteria |
| ------- | ------------- | ---------------- | ------------- |
| **`v0.4.0`** _(now, on `redesign`)_ | **Night Arcade / Tamal Station Alpha** | Full redesign, 3 themes, tiered WebGL2, Discord/social-first Hero, real team & collab portraits, 2×2 Console mosaic, bilingual EN/ES, fixed Daylight hover & Discord embeds | Cutover PR merged to `main` (or Pages switched) & tagged `v0.4.0` |
| **`v0.5.0`** | **Performance (`95/100`) & Repo Hygiene** | Split/minify CSS, AVIF-first mobile Hero, strict lazy loading (`≥ 95/100` mobile & `≤ 250 KB` on all routes), delete unused assets (§1.1), reorganize `docs/` (§1.2), complete `v0.4.0` T+14d review (`TR-I8`) | `test-lh.mjs` ≥ `95` mobile on every route; `TR-I3` & `TR-I8` marked `done` |
| **`v0.6.0`** | **Cartridge 2D/3D Redesign & Mascot Polish** | Execute [cartridge-redesign-plan.md](cartridge-redesign-plan.md) (bespoke appealing 2D & 3D cartridges), integrate Sakbe Corona's master mascot exports + pixel companion (`TR-F2b`), optional `TR-E10` `esbuild` FX bundle | New cartridges & master mascot verified across all 3 themes & Tiers 0–3 |
| **`v0.7.0`** | **Formal Cross-Device QA & Rich Catalog Media** | Complete formal `TR-I4` matrix (real macOS/iOS Safari, Firefox, Samsung Internet, low-end Android), replace remaining itch thumbnails with high-res original covers, add in-game screenshots/GIFs to featured games | `TR-I4` marked `done` with 0 open S0/S1 device bugs |
| **`v0.8.0`–`v0.9.0`** | **Tamal Station Showcase & Automation** | Expand `/console/` with updated hardware photos/build guide, refresh downloadable press kit (`tamal-rosita-press-kit.zip`), add lightweight GitHub Actions CI PR checks (`check-links`, `check-i18n`, `validate-games`, `test-a11y`) | Automated PR checks green; release candidate smoke-tested live |
| **`v1.0.0`** | **Public Stable Release** | All P0/P1 polish complete, `≥ 95/100` Lighthouse Perf & `100/100` A11y on mobile + desktop, final bespoke mascot & cartridge art, verified Search Console & live telemetry, clean `docs/` | Stable `v1.0.0` tagged on `main` |
