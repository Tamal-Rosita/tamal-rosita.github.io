# Vendored `three.js`

- **Pinned version:** `three@0.187.0` (MIT License)
- **Source:** `npm pack three@0.187.0` (`package/build/three.module.js` and `package/build/three.core.js`, minified cleanly via `esbuild` so combined gzip stays within the `<= 200 KB` budget prior to optional `TR-E10` tree-shaking)
- **Import strategy:** Relative ES module import from `assets/js/fx/**`:
  ```js
  import * as THREE from "../../vendor/three/three.module.min.js";
  ```
  No `<script type="importmap">` is required (`three.module.min.js` resolves `./three.core.js` relatively).

## Checksums & Sizes

| File                  | Raw Bytes | Gzip (`-9`) Bytes     | SHA-256                                                            |
| --------------------- | --------- | --------------------- | ------------------------------------------------------------------ |
| `three.module.min.js` | `369641`  | `89679`               | `45e4f31726ba3ff999bcd4a310b7f2eb96500b3b2eecf6e3aab601883259ac21` |
| `three.core.js`       | `395915`  | `105329`              | `04750c60541ce68acf84ea72bdaea4b2dc7696b0501d36faeaa9d1d0cc63ba78` |
| `LICENSE`             | `1081`    | `670`                 | `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc` |
| **Combined JS total** | `765556`  | `195008` (`190.4 KB`) | –                                                                  |

## Upgrade Policy

1. Never link a CDN or floating version.
2. Pack a pinned version locally (`npm pack three@<semver>`), copy `build/three.module.js`, `build/three.core.js`, and `LICENSE`, minify if needed to stay `<= 200 KB` gzipped per file and combined, update checksums/sizes here, and re-run `node tools/test-fx.mjs`, `node tools/check-assets.mjs`, and the Playwright WebGL fallback matrix.
