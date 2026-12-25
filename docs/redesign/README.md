# Tamal Rosita — Website Redesign Plan ("Boot into the Tamal Station")

> **Status:** Wave 1 & Wave 2 complete · Wave 3 complete & cutover-ready on `redesign` (`62` done, `3` review [`TR-I3`, `TR-I4`, `TR-I7`], `1` blocked [`TR-F2b` awaiting `D-02b`], `2` todo [`TR-E10`, `TR-I8`] — 2026-12-24) · created 2026-12-09
> This folder is the single place where the redesign is planned, delegated, documented and later maintained. Jekyll ignores it (`docs/` is excluded in `_config.yml`).

## 1. The idea in 60 seconds

The studio's three public surfaces — **itch.io profile**, **EmulationStation boot/loading splash** for the custom Raspberry-Pi console, and **this website** — currently look like three different brands. The redesign unifies them into one metaphor: _the website is the studio's own console booting up._

- **Look:** "Night Arcade" — deep-purple night, synthwave perspective grid, chunky pixel UI, warm coral/corn-husk accents, and the **hand-painted tamal mascot** as the signature hero. Game Boy-green (**DMG**) and **Day** themes as alternates.
- **Experience:** a short skippable boot → a **title screen** → a **Game Select carousel** of cartridges → a full searchable library of all 15 games → a **Console page** that tells the Raspberry-Pi story → jam timeline, team "Player Select", news. Plus trophies, a 30-second mini-game, easter eggs, and a feed — reasons to come back.
- **Tech:** Jekyll + plain CSS (`@layer` + tokens) + ES modules. **three.js and custom shaders** (perspective grid, starfield, CRT post-process, dithered palette backgrounds, 3D cartridge carousel) as _progressive enhancement_ in four tiers. **Tier 0 (no JS, no WebGL) is a complete, fast, accessible site.** A runtime governor steps effects down on slow devices; users control effects in Options.

## 2. Reading order

| #   | Document                                                 | Read it to…                                                                                                                                                                                                                                                                                                                                                                                                                                            | Audience                 |
| --- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| –   | **This README**                                          | get oriented, see status                                                                                                                                                                                                                                                                                                                                                                                                                               | everyone                 |
| 01  | [Audit](01-audit.md)                                     | understand _why_ (findings F-01…F-24 with evidence)                                                                                                                                                                                                                                                                                                                                                                                                    | everyone                 |
| 02  | [UX strategy & IA](02-ux-strategy-and-ia.md)             | goals, personas, site map, page structure, return-visit systems, metrics                                                                                                                                                                                                                                                                                                                                                                               | UX, content, front-end   |
| 03  | [Art direction](03-art-direction.md)                     | palette, themes, fonts, pixel grid, components, motion, effects, tokens                                                                                                                                                                                                                                                                                                                                                                                | designers, CSS, art      |
| 04  | [Technical architecture](04-technical-architecture.md)   | tiers & fallbacks, file layout, **contracts**, three.js delivery, shaders, budgets                                                                                                                                                                                                                                                                                                                                                                     | engineers                |
| 05  | [Assets](05-assets.md)                                   | inventory, verdicts, what to produce, pipeline, 15-game catalog seed                                                                                                                                                                                                                                                                                                                                                                                   | art, content             |
| 06  | [Backlog](06-backlog.md)                                 | **master issue table**, waves, dependency graph, lanes, ownership                                                                                                                                                                                                                                                                                                                                                                                      | project lead, all agents |
| –   | [Issues](issues/)                                        | **68 issue specs** by workstream (≈ 55k words): [A Foundation](issues/WS-A-foundation.md) · [B Layout & nav](issues/WS-B-layout-navigation.md) · [C Home](issues/WS-C-home.md) · [D Games](issues/WS-D-games.md) · [E WebGL](issues/WS-E-webgl.md) · [F Art & assets](issues/WS-F-art-assets.md) · [G Engagement](issues/WS-G-engagement.md) · [H Content & i18n](issues/WS-H-content-i18n.md) · [I Quality & release](issues/WS-I-quality-release.md) | the agent doing the work |
| 07  | [Agent playbook](07-agent-playbook.md)                   | rules, workflow, PR checklist, handoff templates, kickoff prompt                                                                                                                                                                                                                                                                                                                                                                                       | all agents               |
| 08  | [QA, a11y & performance](08-qa-a11y-perf.md)             | test matrix, fallback verification, budgets protocol                                                                                                                                                                                                                                                                                                                                                                                                   | QA                       |
| 09  | [Maintenance guide](09-maintenance.md)                   | how to run/extend the site afterwards (living)                                                                                                                                                                                                                                                                                                                                                                                                         | owner, maintainers       |
| 10  | [Decisions & open questions](10-decisions.md)            | binding decisions + owner questions with defaults                                                                                                                                                                                                                                                                                                                                                                                                      | owner, leads             |
| –   | [Completion summary (2026-12-25)](summary-2026-12-25.md) | full recap of delivered work & remaining owner items                                                                                                                                                                                                                                                                                                                                                                                                   | owner, team              |

## 3. Wave 0 — owner prerequisites (≈ 10 minutes, before delegating)

- [x] **`git pull`** on `main`: the remote has one commit (`2a67770 Add splash assets for retro console theming`) that this local clone does not. `assets/splash/` (boot/loading splash, logos, 10 s boot video, `.kra` masters) is required by Waves 1–2.
- [x] Skim **`10-decisions.md` → Open questions** and answer any you care about; every question has a default, so none block the start. Most valuable: D-07 (wordmark font), D-11 (which itch.io games to show), D-05 (console photos), D-24 (team portraits).
- [x] Export (or approve downloading) **cover images** for the 15 games into `_source/covers/` (itch thumbnails are 315×250; originals are better). -> Missing originals are the itch.io versions for now, will replace later.
- [x] Decide analytics (D-09) before TR-I6.
- [x] Create integration branch `redesign` (per-issue branches use `tr/<ID>-<slug>`, updated in `10-decisions.md` D-01).

## 4. How delegation works

1. Pick **lanes** (`06-backlog.md §4`): L1 Foundation/CSS, L2 JS core, L3 Content/data, L4 Home UI, L5 WebGL, L6 Pixel art & assets, L7 Features, L8 QA. One agent per lane at a time; mix providers freely.
2. Paste the **kickoff prompt** from `07-agent-playbook.md §9` with the lane and its issue IDs.
3. Waves gate progress: **Wave 1 Foundation (≈ 50 min)** → **Wave 2 Build-out (≈ 75 min, all lanes parallel)** → **Wave 3 Integrate & cut over (≈ 40 min)**. P0 alone ≈ 2 h with 6 agents.
4. Agents update the **Status** column in `06-backlog.md` and post handoff notes in their issue blocks.
5. At each wave end: L8 smoke test + owner reviews a screenshot contact sheet (≤ 15 min).

```mermaid
flowchart TB
  subgraph Tiers["Rendering tiers (DOM-first)"]
    T0["Tier 0 — Baseline<br/>HTML + CSS only"] --> T1["Tier 1 — Lite<br/>JS, canvas-2D, CSS CRT, SFX"] --> T2["Tier 2 — Full<br/>three.js hero + 3D carousel + shaders"] --> T3["Tier 3 — Ultra<br/>bloom, higher res"]
  end
  Gov["Governor + capability detection<br/>+ user Options"] -.steps down.-> Tiers
```

## 5. Current status board

Maintained in [06-backlog.md](06-backlog.md#2-master-issue-table) (single source of truth). Wave 1 (`11/11`) and Wave 2 (`41/41`) are complete; Wave 3 implementation, QA reports, legacy cleanup, and documentation are complete on `redesign` (`62` done, `3` review, `1` blocked, `2` deferred/post-launch `todo`).

| Wave                    | Status                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0 — Owner prerequisites | ☑ done (2026-12-10)                                                                                                                                                      |
| 1 — Foundation          | ☑ done (2026-12-10)                                                                                                                                                      |
| 2 — Build-out           | ☑ done (`41/41` done — 2026-12-13)                                                                                                                                       |
| 3 — Integrate & cutover | ◐ cutover-ready (`TR-I2`/`I5`/`I6`/`D6`/`G3`/`G5`/`H5`/`E8`/`E9` done; `TR-I3`/`I4`/`I7` in `review`; `TR-F2b` `blocked` on `D-02b`; `TR-E10`/`I8` deferred/post-launch) |

## 6. Things worth knowing up front

- **Wave 1 assets & hygiene completed on `redesign`:** `assets/splash/` and `assets/consoles/` raw masters were moved to `_source/` (`TR-A1`), legacy duplicates were removed and heavy legacy assets moved to `_source/legacy/` (`TR-F6`), muted `station-boot.{webm,mp4}` + poster were encoded, brand exports (`mascot-tamal-{256,512,1024}` + `logo-wordmark*`) were generated (`TR-F2`), and `tools/palettes/*.png` + `tools/contrast.mjs` passed WCAG AA (`TR-F1`).
- **Owner decisions finalised in Wave 1 (`10-decisions.md`):** `D-02a` confirmed `--tr-coin-400` as `#E2E6F3` (silver-platinum), `D-03` confirmed `"Tamal Station"` in `console.name` i18n, and `D-24b` mapped the owner sprite (`assets/team/character_portrait.png`) to `jaime-hdz`.
- **Catalog scope (D-11):** the top 15 games on itch.io are seeded as 30 bilingual `_projects/*.md` files (`TR-D1`); the bottom 6 on the profile are external studio recommendations (excluded).
- **Wordmark font (D-07):** confirmed as `Press Start 2P`, self-hosted alongside `Jersey 15` and `Atkinson Hyperlegible` (`TR-A3`).
- The old concept image (`docs/concept/wip-landing-page.jpg`) contains a photo of a real person used as a placeholder frame — do not reuse it on the site.
- The itch.io profile is the visual reference for colours (`#1C0D2F` bg, `#27183A` cards, `#402563` borders, `#E78889` links, Jersey 15 font).
- All numbers in "targets" are _proposals_ until a GA4 baseline is exported (`01-audit.md §4`).
