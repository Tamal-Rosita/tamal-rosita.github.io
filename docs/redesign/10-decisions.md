# 10 — Decision Log & Open Questions

> ADR-style log. **Decided** items are binding (change them only by adding a new entry that supersedes). **Open** items have a **default** that agents proceed with, so nobody is blocked waiting for the owner.

## Decided

| ID | Decision | Rationale | Date |
|---|---|---|---|
| D-01 | All work integrates onto branch `redesign`; per-issue branches use `tr/<ID>-<slug>` (changed from `redesign/main` + `redesign/<ID>` because Git cannot hold both `refs/heads/redesign` and `refs/heads/redesign/*`); no partial merges to `main`; single cutover (TR-I7). | Live site must never be half-redesigned; matches existing `redesign` branch. | 2026-12-10 |
| D-02a | **`#E2E6F3`** (silver-platinum, `14.67:1` on `#1C0D2F`, `13.18:1` on `#27183A`) confirmed for `--tr-coin-400` / `--tr-coin` (replaces `#FFD36B`). | Confirmed by owner / Wave 1 F1 contrast pack (`F1-owner-pack.md`); passes WCAG AA/AAA on Night. | 2026-12-10 |
| D-02b | Pixel-art mascot sprite (`TR-F2b`, 32/64 px) remains deferred/P2 for now; trophies use the approved silver-platinum accent (`D-02a` = `#E2E6F3`). | Keeps Wave 1–2 focused on core brand + trophy accent. | 2026-12-10 |
| D-03 | Brand name of the custom console/theme confirmed as **`"Tamal Station"`**, stored in `_data/i18n/{en,es}.yml` under `console.name`. | Confirmed during Wave 1 (`TR-H2`); single i18n key allows global swap if needed later. | 2026-12-10 |
| D-04 | Hero sub-line confirmed: `"Arcade-style & Game Boy games made in Mexico. Now running on our own consoles and handhelds."` | Confirmed by owner in Wave 0 (`home.hero.sub`). | 2026-12-10 |
| D-05 | Console hardware photo (`assets/consoles/GamePi_Custom_BatoceraLinux.jpg`) and 3 YouTube Shorts (`assets/consoles/yt_video_list.txt`) provided for `/console/` and home teaser. Embed Shorts via click-to-load `youtube-nocookie.com` facades so zero third-party bytes load on first paint. | Owner supplied hardware media in Wave 0. | 2026-12-10 |
| D-06 | EmulationStation theme is **not** downloadable/open-source yet; Console page uses `"Follow for updates"` CTAs only. | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-07 | Splash wordmark font is **`Press Start 2P`** (already self-hosted in TR-A3). Ship wordmark lockups/bitmap exports where exact lockup spacing with the mascot is needed. | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-08 | No newsletter or contact form; use `mailto:` + studio social links. | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-09 | Keep **GA4** with an in-brand **consent/acknowledge banner**. Implement non-blocking after `load` (Consent Mode v2 denied by default until user acknowledges) so first paint stays at 0 third-party requests (`TR-I6`). | Owner decided on full analytics with user acknowledgement. | 2026-12-10 |
| D-10 | Console page is silent by default (no background chiptune loop). | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-11 | Catalog scope is strictly the **top 15 games** on `tamalrosita.itch.io` (bottom 6 are external studio recommendations, excluded). Add missing entries among those 15 and update platform/engine metadata per `05-assets.md §4` (`mobile` and `console` platforms included). Covers already staged in `_source/covers/` (+ `assets/naia.png`). | Owner clarified studio authorship in Wave 0. | 2026-12-10 |
| D-13 | **No build step in v1**: plain modern CSS with native `@layer` + native ES modules; dev-only Node tools in `tools/`. | GitHub Pages classic deploy has no Node/CI; simplicity for maintainers. | 2026-12-09 |
| D-14 | Keep all existing URLs; add `/console/`, `/news/`, `/press/`(opt), `/404.html`. Nav label "Games" for `/projects/`. | Preserve SEO/links. | 2026-12-09 |
| D-15 | Default theme **Night**; honour `prefers-color-scheme: light` → **Day**; **DMG** is a user choice. Resolved pre-paint. | Brand consistency with itch.io + accessibility. | 2026-12-09 |
| D-16 | Self-host fonts (Jersey 15, Press Start 2P, Atkinson Hyperlegible), drop Google Fonts and VT323. | Performance, privacy, offline. | 2026-12-09 |
| D-17 | Sound **off by default**; WebAudio-synthesised SFX only. | Courtesy, zero asset weight. | 2026-12-09 |
| D-18 | Tiered rendering 0–3 with DOM-first architecture; canvas always decorative (`aria-hidden`). | Accessibility + fallback guarantee. | 2026-12-09 |
| D-19 | three.js vendored (pinned) and lazy-loaded; scenes use hand-written shaders only (no lights/PBR/loaders). Optional tree-shake bundle later (TR-E10). | Small, deterministic, theme-able. | 2026-12-09 |
| D-20 | The "room with lamps" metaphor is retired; the metaphor is "boot into the Tamal Station". The lamp toggle is replaced by a real Options control. | Brand unification (F-08, F-12). | 2026-12-09 |
| D-21 | Hosting stays GitHub Pages branch-deploy (no GitHub Actions deployment). | No infra change needed. | 2026-12-09 |
| D-22 | Painted mascot is preserved as-is, placed in a pixel world (as in the splash art). | It is the signature contrast. | 2026-12-09 |
| D-23 | Engagement systems are local-only, cosmetic, and clearable; no accounts, no dark patterns. | Ethics + privacy. | 2026-12-09 |
| D-24a | Use owner-provided sprite (`assets/team/character_portrait.png` 64×64 + `character_spritesheet.png` 288×240) for the owner's team card, and palette-tinted silhouette avatars for the other 3 members. | Owner supplied sprite assets in Wave 0. | 2026-12-10 |
| D-24b | Owner sprite (`assets/team/character_portrait.png` + `character_spritesheet.png`) mapped to **`jaime-hdz`** in `_data/team.yml` (implemented in Wave 2 `TR-F4` / `TR-C7`). | Confirmed default mapping from Wave 0/1; one-line slug swap if changed later. | 2026-12-10 |
| D-25 | Jam timeline derived from itch descriptions (2018, 2019, 2021, 2023, 2024, MGWJ 2025/2026, 1-BIT JAM 14). | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-26 | Boot overlay is silent (no first-visit boot jingle). | Confirmed by owner in Wave 0. | 2026-12-10 |
| D-27 | News feed is a Liquid-rendered Atom file over `_data/news.yml` (not `jekyll-feed`). | `jekyll-feed` cannot read data files; keeps one source of truth with the home strip. | 2026-12-09 |
| D-28 | Contract amendments A-01…A-20 (`04 §12`) adopted after issue-spec review. | Removes ambiguities found by the seven spec writers. | 2026-12-09 |
| D-29 | Analytics deferral (TR-I6) is P0 for cutover; GA4 with consent banner per D-09. | Zero third-party requests on first paint is a budget item. | 2026-12-10 |

## Open questions for the owner (with defaults — non-blocking)

No open blocking questions remain for Wave 1–2 (`D-02a`, `D-03`, and `D-24b` moved to **Decided** on `2026-12-10`). Any new Wave 2/3 product questions can be appended below with defaults before work proceeds.

## Change log of this plan

| Date | Change | By |
|---|---|---|
| 2026-12-09 | Initial plan, audit, architecture and backlog created | Planning agent |
| 2026-12-10 | Added decisions by owner on some of the open questions, others set to default. | Owner |
| 2026-12-10 | Synced Wave 0 completion, branch convention (`redesign` + `tr/*`), and owner decisions across redesign docs. | Orchestrator |
| 2026-12-10 | Wave 1 completed & contracts frozen (`04 §12 A-05` `crt: 60`/`volume: 0.6`, `A-12`, Day `--tr-bg-deep: #E5D9C8` & `--tr-border: #8C7760`); moved `D-02a`, `D-03`, and `D-24b` to Decided. | Orchestrator |
| 2026-12-13 | Wave 2 completed (`41/41` done), `/projects/naia/` CLS fixed to `0`, shared 3D carousel canvas visibility & sub-page dither contrast fixed. | Orchestrator |
| 2026-12-24 | Wave 3 completed on `redesign` (`TR-I6`, `TR-G3`, `TR-G5`, `TR-H5`, `TR-D6`, `TR-E8`, `TR-E9`, `TR-I2`, `TR-I3`, `TR-I4`, `TR-I5`, legacy v1 cleanup for `TR-I7`). `TR-F2b` remains `blocked` awaiting `D-02b` approval; `TR-E10` (`esbuild`) deferred P2; `TR-I7` PR merge to `main` & `TR-I8` post-launch review await owner. | Orchestrator |