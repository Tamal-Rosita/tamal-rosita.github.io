# Active Placeholders & Pending Owner Decisions

> Maintained by L6 (`TR-F*`) and L3 (`TR-D1`) per `docs/redesign/05-assets.md §5`. Any provisional asset shipped while an owner asset/decision is pending must be listed here and cleared or waived before cutover (`TR-I5`).

## Wave 1 Decision & Asset Status

| ID / Asset | Status | Details / Downstream Handling | Owner / Target |
|---|---|---|---|
| `D-02a` (`--tr-coin-400`) | **Confirmed (`#E2E6F3`)** | Silver-platinum (`#E2E6F3`, `14.67:1` on `#1C0D2F`) confirmed for `tools/palettes/{night,extended-night}.png`, `tools/contrast.mjs`, and `assets/css/tokens.css`. | `TR-F1`, `TR-A2` (Wave 1) |
| `D-05` (Console hardware & ES screenshots) | **Source supplied in Wave 0; Wave 2 pixel sprites pending** | Hardware photo `_source/consoles/GamePi_Custom_BatoceraLinux.jpg` and 3 YouTube Shorts (`_source/consoles/yt_video_list.txt`) + ES screenshots (`boot-logo.png`, `logo.png`) are exported in `TR-F6`. Pixel-art console sprites (`console-station-front`, `console-station-3q`) remain Wave 2 (`TR-F3`). | `TR-F6` (Wave 1), `TR-F3` / `TR-H4` (Wave 2) |
| `D-24` (Team portraits) | **Owner sprite supplied; 3 member silhouettes pending Wave 2** | Owner sprite (`assets/team/character_portrait.png` `64×64`, `character_spritesheet.png` `288×240`) mapped by default to `jaime-hdz` (`D-24b`). Remaining 3 team members will receive palette-tinted placeholder silhouettes in Wave 2 (`TR-F4`). Temporary legacy `_layouts/about.html` portrait uses `mascot-tamal-256.webp` (`TR-F6`) until `TR-H3` migrates About. | `TR-F6` (Wave 1), `TR-F4` / `TR-C7` (Wave 2) |

## Placeholder Assets Registry

| Path | Purpose | Replacing Issue / Decision | Status |
|---|---|---|---|
| `assets/img/covers/placeholder-cover.webp` (`+ -160.webp`) | 10:9 Night Arcade fallback cover (`320×288`, 5.4 KB; `160×144`, 2.2 KB) originally used by the 11 `itch_only: true` catalog stubs in `_projects/` | `TR-F9` (cover normalisation from `_source/covers/` + `assets/naia.png`) / `D-11` | **Resolved (Wave 2 `TR-F9`)** — all 15 games now point to `/assets/img/covers/<ref>.webp`; placeholder files retained on disk as fallback for future entries |
