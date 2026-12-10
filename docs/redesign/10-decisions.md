# 10 — Decision Log & Open Questions

> ADR-style log. **Decided** items are binding (change them only by adding a new entry that supersedes). **Open** items have a **default** that agents proceed with, so nobody is blocked waiting for the owner.

## Decided

| ID | Decision | Rationale | Date |
|---|---|---|---|
| D-01 | All work on branch `redesign/main`; per-issue branches `redesign/<ID>-<slug>`; no partial merges to `main`; single cutover (TR-I7). | Live site must never be half-redesigned. | 2026-12-09 |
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

| D-27 | News feed is a Liquid-rendered Atom file over `_data/news.yml` (not `jekyll-feed`). | `jekyll-feed` cannot read data files; keeps one source of truth with the home strip. | 2026-12-09 |
| D-28 | Contract amendments A-01…A-20 (`04 §12`) adopted after issue-spec review. | Removes ambiguities found by the seven spec writers. | 2026-12-09 |
| D-29 | Analytics deferral (TR-I6) is P0 for cutover; the consent/provider choice (D-09) stays open with a default. | Zero third-party requests on first paint is a budget item. | 2026-12-09 |

## Open questions for the owner (with defaults)

| ID | Question | Default agents use meanwhile | Blocks | Needed by |
|---|---|---|---|---|
| D-02 | Approve (a) the new **silver-platinum** `#FFD36B` accent for trophies/scores and (b) a **pixel-art mascot sprite** (32/64 px) for tiny UI uses? | (a) yes, trophies only; | F1, F4, G1 polish | Wave 2 review |
| D-03 | Name of the custom console/theme: "Tamal Station" is a **working name**. Real name? | Use "Tamal Station" in i18n keys-values only (one place: `console.name`) so it can be swapped globally | H4, C5 | Before launch |
| D-04 | Confirm hero sub-line claims: "Arcade-style & Game Boy games made in Mexico. Now running on our own consoles and handhelds." | Use it; flagged in `home.hero.sub` | C2 | Before launch |
| D-05 | Provide photos/renders of the Raspberry-Pi console + EmulationStation theme screenshots (H-01/H-02). | Photos placed in assets/consoles/ and youtube short videos are inside the yt_video_list.txt file | H4 final | Before launch |
| D-06 | Will the ES theme be **downloadable/open-source**? | No download CTA; "Follow for updates" only | H4 | Before launch |
| D-07 | Which font is used in the splash wordmark ("Tamal Rosita / Game studio")? | Font is Press Start 2P | F2, A3 | Wave 1 |
| D-08 | Newsletter or contact form? | None; mailto + social links | G6, H5 | – |
| D-09 | **Analytics:** keep GA4 (deferred + consent banner) or switch to privacy-friendly (GoatCounter/Plausible)? | Keep GA4, load on site load, add consent banner | I6 | Before launch |
| D-10 | Provide a chiptune loop (≤ 300 KB) for the Console page? Who composes/licenses? | None; silent | F8/H4 | – |
| D-11 | Which of the 21 itch.io games appear on the main site (`featured`, `hidden`)? Any rights concerns (e.g. *The Beatles Help!* demo, third-party assets)? Missing metadata (year, engine, platform) for 14 games. | There should only be the 15 top games on itch.io, bottom 6 are studio recommendations for players, not own. Please add entry for missing games (from those 15) and update metadata | D1, D2, C3 | Wave 2 |
| D-24 | Team portraits: provide references/permission for 64×64 pixel portraits of the 4 members. | Added assets/team/character_portrait.png sprite for myself, Use generic silhouette avatars for the rest | C7, H3 | Before launch |
| D-25 | Jam list accuracy for the "Save Files" timeline (years, jam names). | Derived from itch descriptions (2018, 2019, 2021, 2023, 2024, MGWJ 2025/2026, 1-BIT JAM 14) | C6 | Wave 2 |
| D-26 | Is the studio comfortable with sound-on opt-in "boot" jingle at first visit? | No (silent boot) | C1 | – |

## Change log of this plan

| Date | Change | By |
|---|---|---|
| 2026-12-09 | Initial plan, audit, architecture and backlog created | Planning agent |
| 2026-12-10 | Added decisions by owner on some of the open questions, others set to default. | Owner |