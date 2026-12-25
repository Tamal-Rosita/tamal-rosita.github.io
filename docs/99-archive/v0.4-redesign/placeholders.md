# Historical Placeholders & Decisions Record (`v0.4.0`)

> Maintained by L6 (`TR-F*`) and L3 (`TR-D1`) per `docs/redesign/05-assets.md §5`.

## Current Status (2026-12-25)

| ID / Asset                                 | Status                          | Details                                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `D-02a` (`--tr-coin-400`)                  | **Confirmed (`#E2E6F3`)**       | Silver-platinum (`#E2E6F3`, `14.67:1` on `#1C0D2F`).                                                                                                                                                                                                                                                                                 |
| `D-02b` (`TR-F2b` pixel mascot)            | **Pending owner decision (P2)** | Painted tamal mascot currently ships as the hero centerpiece; pixel-art 32/64 px variant remains blocked/optional.                                                                                                                                                                                                                   |
| `D-05` (Console hardware & ES screenshots) | **Hardware photo live**         | Real `gamepi-hardware-*.{avif,webp}` photo is live on `/console/` and the Home `studio-duo` card. 3 YouTube Shorts are rendered as click-to-load thumbnails in the Console 2×2 mosaic. Optional pixel sprites `console-station-{front,3q}.{png,webp}` remain in repo.                                                                |
| `D-24` (Team & Collaborator portraits)     | **100% Resolved (2026-12-25)**  | All 4 core team members (`CaffeineWorks`, `Sakbe Corona`, `Jaime Hdz`, `Seb Porthoz`) and all 5 artistic collaborators (`Cristian Téllez`, `David Astronomo`, `Koko Chanel`, `Tramario`, `Gary Roberts`) now use real, normalized, static `64×64` lossless WebP sprites. All `placeholder-*` and `*-idle.*` files have been deleted. |
| Archive game years (`D-11`)                | **100% Resolved (2026-12-24)**  | All 15 games (30 EN/ES files) now have confirmed release years (`2018–2026`); `validate-games.mjs` reports `0` warnings.                                                                                                                                                                                                             |

## Remaining Optional / Deferred Items

1. `112` `TBD-owner` optional metadata fields in `_projects/*.md` (e.g., `tagline`, `players`, `controls`, `playtime` on `itch_only` stubs — non-blocking).
2. `TR-E10` (`esbuild` tree-shaken FX bundle) — deferred P2 (`three@0.187.0` is already `190.4 KB gz`, under the `200 KB gz` cap).
3. `TR-I3` (Slow-4G transfer budget tuning), `TR-I4` (real-device Firefox / Safari / iOS / Android smoke check), `TR-I7` (merge `redesign` → `main`), and `TR-I8` (2-week post-launch review).
