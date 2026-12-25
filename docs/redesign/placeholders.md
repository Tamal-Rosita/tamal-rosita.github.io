# Active Placeholders & Pending Owner Decisions

> Maintained by L6 (`TR-F*`) and L3 (`TR-D1`) per `docs/redesign/05-assets.md §5`. Any provisional asset shipped while an owner asset/decision is pending must be listed here and cleared or waived before cutover (`TR-I5`).

## Wave 1 Decision & Asset Status

| ID / Asset | Status | Details / Downstream Handling | Owner / Target |
|---|---|---|---|
| `D-02a` (`--tr-coin-400`) | **Confirmed (`#E2E6F3`)** | Silver-platinum (`#E2E6F3`, `14.67:1` on `#1C0D2F`) confirmed for `tools/palettes/{night,extended-night}.png`, `tools/contrast.mjs`, and `assets/css/tokens.css`. | `TR-F1`, `TR-A2` (Wave 1) |
| `D-05` (Console hardware & ES screenshots) | **Source supplied in Wave 0; Wave 2 pixel sprites provisional** | Hardware photo `_source/consoles/GamePi_Custom_BatoceraLinux.jpg` and 3 YouTube Shorts (`_source/consoles/yt_video_list.txt`) + ES screenshots (`boot-logo.png`, `logo.png`) are exported in `TR-F6`. Pixel-art console sprites (`console-station-front`, `console-station-3q`) are generated in `TR-F3` (`F3-shells-consoles-sheet.png`) and flagged provisional pending `D-05` owner review. | `TR-F6` (Wave 1), `TR-F3` / `TR-H4` (Wave 2) |
| `D-24` (Team portraits) | **Owner sprite supplied; 3 member silhouettes active** | Owner sprite (`assets/team/character_portrait.png` `64×64`, `character_spritesheet.png` `288×240`) exported to `assets/img/team/jaime-hdz{,-idle}.{png,webp}` (`D-24b`). Remaining 3 team members (`CaffeineWorks`, `D. Corona`, `Seb Porthoz`) use palette-tinted placeholder silhouettes (`TR-F4`). | `TR-F6` (Wave 1), `TR-F4` / `TR-C7` / `TR-H3` (Wave 2) |

## Placeholder Assets Registry

| Path | Purpose | Replacing Issue / Decision | Status |
|---|---|---|---|
| `assets/img/covers/placeholder-cover.webp` (`+ -160.webp`) | 10:9 Night Arcade fallback cover (`320×288`, 5.4 KB; `160×144`, 2.2 KB) originally used by the 11 `itch_only: true` catalog stubs in `_projects/` | `TR-F9` (cover normalisation from `_source/covers/` + `assets/naia.png`) / `D-11` | **Resolved (Wave 2 `TR-F9`)** — all 15 games now point to `/assets/img/covers/<ref>.webp`; placeholder files retained on disk as fallback for future entries |
| `assets/img/consoles/console-station-{front,3q}.{png,webp}` | `128×128` PNG-8 & lossless WebP pixel sprites depicting the NESPi-style Batocera station (`D-05`) | `TR-F3` / `D-05` owner review on `docs/redesign/approvals/F3-shells-consoles-sheet.png` | **Provisional (`TR-F3`)** — awaiting `D-05` owner approval |
| `assets/img/team/placeholder-{caffeineworks,d-corona,seb-porthoz}{,-idle}.{png,webp}` | `64×64` Night Arcade palette-tinted RPG silhouette avatars + 2nd idle frame for `CaffeineWorks`, `D. Corona`, and `Seb Porthoz` | `TR-F4` / `D-24` custom member portraits | **Active placeholder (`TR-F4`)** — consumed by `TR-C7` and `TR-H3` until custom portraits arrive |

## Wave 3 Audit (`TR-I5`, 2026-12-24)

- Scanned `_layouts/`, `_includes/`, `_projects/`, `_data/`, and `assets/`: zero unwaived `lorem`, `FIXME`, or legacy `chayanne.png` references remain.
- Approved/waived items remaining for owner follow-up after preview:
  1. `console-station-{front,3q}.{png,webp}` — provisional sprites awaiting optional `D-05` owner art tweak.
  2. `placeholder-{caffeineworks,d-corona,seb-porthoz}{,-idle}.{png,webp}` — covered by `D-24a` (palette-tinted silhouette avatars approved until custom sprites arrive).
  3. 128 `TBD-owner` optional metadata fields in `_projects/*.md` (non-blocking stubs; 2 existing `validate-games` year warnings on `super-penguin-rescue-64`).
