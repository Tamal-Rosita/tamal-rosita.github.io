# F1 — Owner Palette & Contrast Approval Pack

> **Issue:** `TR-F1` · **Branch:** `tr/TR-F1-palette-contrast`
> **Artifacts:** `F1-swatch-sheet.png`, `F1-contrast-table.md`, `tools/palettes/{night,dmg,day,extended-night}.png`

## 1. `D-02a` Trophy / Score Accent — Confirmed `#E2E6F3` (Silver-Platinum)

- **Confirmed hex:** `--tr-coin-400` / `--tr-coin` = **`#E2E6F3`** (replaces legacy `#FFD36B` proposal).
- **Contrast on Night:** `14.67:1` against `--tr-bg` (`#1C0D2F`), `13.18:1` against `--tr-surface` (`#27183A`) — passes WCAG 2.1 AA/AAA.
- **Role separation:** `--tr-coin-400` (`#E2E6F3`) marks trophies, scores, and `NEW` badges; `--tr-husk-400` (`#D19574`, `7.20:1` on bg / `6.46:1` on surface) remains the warm secondary accent.

## 2. Verified Night, DMG & Day Sub-Tokens (`SPEC.md §4.3`)

### Night (`tools/palettes/night.png` `14×1` + `extended-night.png` `16×1`)

- Base 14 colors: `#150E28`, `#1C0D2F`, `#27183A`, `#402563`, `#7B3FBF`, `#FEFEFC`, `#B8A9E0`, `#A89BC4`, `#E78889`, `#BF6C6A`, `#D19574`, `#AEB4E8`, `#E2E6F3`, `#8BAC0F`.
- Extended +2 stops (`extended-night.png`): `#F4B1B1` (`--tr-accent-hi` / `--tr-bevel-hi`), `#2A1245` (`--tr-sky-horizon`).
- Non-text / decorative classifications:
  - `--tr-grid-500` (`#7B3FBF`, `2.88:1` on `#1C0D2F`): decorative / glow-only.
  - `--tr-line-600` (`#402563`, `1.45:1` on `#1C0D2F`): structural divider line only (interactive focus uses `--tr-focus` `#AEB4E8` at `9.14:1` / `8.21:1`).
  - `--tr-coral-600` (`#BF6C6A`, `4.85:1` with `#1C0D2F`): button-fill / pressed bevel only.

### DMG (`tools/palettes/dmg.png` `4×1`)

- Strictly 4 colors: `#0F380F`, `#306230`, `#8BAC0F`, `#9BBC0F`.
- `--tr-surface` is pinned to **`#0F380F`** so body text `#9BBC0F` (`6.02:1`) and secondary/border `#8BAC0F` (`5.03:1`) pass WCAG AA `>= 4.5:1`.
- `#306230` (vs `#9BBC0F` = `3.29:1`) is restricted to decorative fills, grid lines, and large/button-fill-only surfaces.

### Day (`tools/palettes/day.png` `9×1` + Semantic Overrides)

- Core & verified sub-tokens in `day.png`:
  - `--tr-bg`: `#F6EEE3`
  - `--tr-surface`: `#EADFD0`
  - `--tr-bg-deep`: `#E5D9C8` (`#9A3F58` = `4.68:1 >= 4.5:1`; `#8C7760` = `3.07:1 >= 3.0:1`)
  - `--tr-border`: **`#8C7760`** (`3.71:1` on `#F6EEE3`, `3.24:1` on `#EADFD0`, `3.07:1` on `#E5D9C8` — meets `>= 3.0:1` UI border requirement; replaces `#C7B49E`)
  - `--tr-text`: `#2A1A33` (`14.11:1` / `12.34:1`)
  - `--tr-text-2`: `#513A5E` (`8.63:1` / `7.54:1`)
  - `--tr-text-3`: `#634B70` (`6.59:1` / `5.76:1`)
  - `--tr-accent`: `#9A3F58` (`5.66:1` / `4.95:1`)
  - `--tr-accent-press`: `#7A2D43` (`9.11:1` with `#FEFEFC`)
- Semantic overrides for `assets/css/themes/day.css` (all `>= 4.5:1` on both `#F6EEE3` and `#EADFD0`):
  - `--tr-on-accent`: `#FEFEFC` (`6.45:1` on `#9A3F58`)
  - `--tr-accent-hi` / `--tr-bevel-hi`: `#C96D85`
  - `--tr-accent-2`: `#7A4626` (`6.68:1` / `5.84:1`)
  - `--tr-info`: `#3E4885` (`7.39:1` / `6.46:1`)
  - `--tr-focus`: `#3E4885` (`7.39:1` / `6.46:1`)
  - `--tr-coin`: `#4A526B` (`6.74:1` / `5.89:1`)
  - `--tr-ok`: `#3B5E08` (`6.54:1` / `5.72:1`)
  - `--tr-grid`: `#8D5CA8` (decorative horizon grid)
  - `--tr-sky-horizon`: `#EADFD0`

## 3. Automated Gate Verification

- `magick identify tools/palettes/*.png` confirmed `14x1`, `4x1`, `9x1`, `16x1` with exact color counts (`14`, `4`, `9`, `16`).
- `node tools/contrast.mjs` passed with exit code `0` and generated `docs/redesign/approvals/F1-contrast-table.md`.
