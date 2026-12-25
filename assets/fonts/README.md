# Self-Hosted Web Fonts (`assets/fonts/`)

Pre-subsetted `.woff2` files fetched from Google Fonts CSS2 API (Chrome WOFF2 user-agent) so the site makes **zero third-party font requests**.

## Files & Sizes

| File                                         | Family / Weight                    | Subset / Range                         |  Bytes | Preloaded |
| -------------------------------------------- | ---------------------------------- | -------------------------------------- | -----: | :-------: |
| `jersey-15-latin.woff2`                      | Jersey 15 (400)                    | Latin (`U+0000-00FF`, …)               | 16,580 |    Yes    |
| `jersey-15-latin-ext.woff2`                  | Jersey 15 (400)                    | Latin-Ext (`U+0100-02BA`, …)           | 12,496 |    No     |
| `atkinson-hyperlegible-400-latin.woff2`      | Atkinson Hyperlegible (400)        | Latin (`U+0000-00FF`, …)               | 17,208 |    Yes    |
| `atkinson-hyperlegible-400-latin-ext.woff2`  | Atkinson Hyperlegible (400)        | Latin-Ext (`U+0100-02BA`, …)           |  9,384 |    No     |
| `atkinson-hyperlegible-400i-latin.woff2`     | Atkinson Hyperlegible (400 italic) | Latin                                  | 18,292 |    No     |
| `atkinson-hyperlegible-400i-latin-ext.woff2` | Atkinson Hyperlegible (400 italic) | Latin-Ext                              |  9,796 |    No     |
| `atkinson-hyperlegible-700-latin.woff2`      | Atkinson Hyperlegible (700)        | Latin                                  | 17,524 |    No     |
| `atkinson-hyperlegible-700-latin-ext.woff2`  | Atkinson Hyperlegible (700)        | Latin-Ext                              |  9,372 |    No     |
| `press-start-2p-latin.woff2`                 | Press Start 2P (400)               | Latin                                  | 12,512 |    No     |
| `press-start-2p-latin-ext.woff2`             | Press Start 2P (400)               | Latin-Ext                              |  9,856 |    No     |
| `press-start-2p-arrows.woff2`                | Press Start 2P (400)               | Arrows (`U+2190-2193, U+25B6, U+25C0`) |  2,516 |    No     |

- **Preloaded budget:** `jersey-15-latin.woff2` (16,580 B) + `atkinson-hyperlegible-400-latin.woff2` (17,208 B) = **33,788 bytes** (33.0 KB, well under the 60 KB / 61,440 B budget).

## Glyph Coverage Verification (cmap table inspection)

All `.woff2` files were decompressed with `woff2_decompress` and checked via sfnt `cmap` (Format 4 / Format 12) inspection:

### Spanish & Latin-1 punctuation (`ñ Ñ ¿ ¡ á é í ó ú ü`)

- **`jersey-15-latin.woff2`**: `ñ Ñ ¿ ¡ á é í ó ú ü` — **100% covered**.
- **`press-start-2p-latin.woff2`**: `ñ Ñ ¿ ¡ á é í ó ú ü` — **100% covered**.
- **`atkinson-hyperlegible-400-latin.woff2`** (and `400i`, `700`): `ñ Ñ ¿ ¡ á é í ó ú ü` — **100% covered**.

### Directional arrows & UI triangles (`← → ↑ ↓ ▶ ◀`)

- **`press-start-2p-latin.woff2`**: covers `↑` (`U+2191`) and `↓` (`U+2193`).
- **`press-start-2p-arrows.woff2`**: fetched specifically via Google Fonts `&text=←→↑↓▶◀`; covers **all 6 glyphs** (`← → ↑ ↓ ▶ ◀`) natively in `Press Start 2P`.
- **`Jersey 15`** and **`Atkinson Hyperlegible`**: upstream Google Fonts typefaces do **not** contain `←`, `→`, `↑`, `↓`, `▶`, or `◀` (verified via both cmap inspection and per-codepoint `&text=` queries returning HTTP 400).
  - **Fallback policy:** For UI controls/hints/buttons, use `.tr-icon` SVG masks (`play`, `arrow-left`, `arrow-right` from `assets/img/ui/icons/`) or `--tr-font-label` (`Press Start 2P`, which includes `press-start-2p-arrows.woff2`). Do not rely on `Jersey 15` or `Atkinson Hyperlegible` for `▶`/`◀`/`←`/`→`.
