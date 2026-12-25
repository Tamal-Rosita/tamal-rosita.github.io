# 02 — 2D & 3D Cartridge Redesign Plan (Next Up — `v0.5.0`)

> **Status:** `#1` next implementation priority on the [v0.4.0 → v1.0.0 roadmap](01-roadmap-v0.4-to-v1.0.md) — ready to build once the 3 quick design choices in §6 are confirmed.

---

## 1. Diagnosis of Current Cartridge Visuals

### 2D Cartridges (`_includes/components/cartridge.html`, `assets/css/components/cartridge.css`)

- **Flat rectangular box:** Rendered as a CSS box with horizontal border lines (`.tr-cart__grip`) while the pixel-shell PNG overlays (`.tr-cart__sprite`) lack distinct silhouette depth across consoles.
- **Weak platform differentiation:** Game Boy, N64, Arcade MVS, PC, and VR cartridges read too similarly at thumbnail scale (`sm`/`md`).
- **Low label framing contrast:** The `10:9` cover label sits flush with a thin inner border; no recessed molded lip, corner bevel, or subtle sheen separates artwork from plastic.
- **Missing hardware cues:** Missing iconic details (top corner notch, grip ribs, embossed bottom arrow, subtle metallic connector pin strip).

### 3D Cartridges (`assets/js/fx/scenes/carousel3d.js`, `assets/js/fx/shaders/foil.glsl.js`)

- **Plain unchamfered slab:** Flat `BoxGeometry(1.0, 1.2, 0.12)` tinted a single uniform color via `MeshLambertMaterial`, reading like a plain rectangular brick.
- **Floating front plane:** `PlaneGeometry(0.82, 0.738)` at `z = 0.061` sits without a recessed plastic bezel, top grip grooves, or console-specific silhouette.
- **Jagged edges at Tier 2:** At `1/4` internal resolution (`--tr-px: 4`), thin angled side cartridges show stair-stepping and chromatic fringe.
- **Flat lighting & ungrounded stage:** Single Lambert directional light lacks rim/specular separation, and cartridges float without a grounded contact shadow.

---

## 2. Shared Art Direction Goals

1. **Instant console silhouettes:** Visitors tell **Game Boy**, **Arcade PCB/MVS**, **N64**, **PC Disk/Jewel**, and **VR** cartridges apart in half a second.
2. **Cohesive 2D ↔ 3D parity:** Identical shell colors, grip bands, notch placement, and `10:9` recessed label proportions across Tier `0/1` (2D) and Tier `2/3` (3D).
3. **Cover art is the star:** High-contrast recessed bezel frames the game cover sharply with zero muddy tint.
4. **3-Theme plastic harmony:** Clean contrast across **Night Arcade** (deep indigo/lilac + warm rim), **Game Boy DMG** (4-stop `#0F380F`–`#9BBC0F` greens), and **Daylight** (tactile charcoal/plum or warm retro matte shells).

---

## 3. 2D Cartridge Upgrade (`cartridge.html`, `cartridge.css`)

1. **Distinct per-console silhouettes & details:**
   - **Game Boy:** classic stepped top-right corner notch, 3 molded grip ribs, recessed `10:9` label well, subtle downward eject triangle.
   - **Arcade:** taller MVS/PCB block with marquee accent bar and bottom metallic contact pins (`#E2E6F3` / `#D19574`).
   - **N64:** domed/chamfered upper shoulders with side grip grooves.
   - **PC / Web:** sleek 3.5" diskette / jewel-case silhouette with metal shutter accent band.
   - **VR:** chamfered holo module with coral/plate edge trim.
2. **Recessed label bezel & subtle hover sheen:** `2–3 px` inner shadow around `.tr-cart__label` so cover artwork sits physically _inside_ the shell, plus a gentle diagonal sheen on hover/active (`motion === 'full'`).
3. **Mobile sizing & contrast:** Stronger drop shadow against `--tr-bg-deep` and tighter outer padding so covers read larger on `360 px` viewports.

---

## 4. 3D Cartridge Upgrade (`carousel3d.js`, `foil.glsl.js`)

1. **Composite low-poly per-console meshes (`< 150` tris/cart, zero external GLTF downloads):**
   - Outer shell silhouette (`ExtrudeGeometry` with `bevelEnabled: false` for console-accurate notches/domes), raised 3-rib top grip bar, physical recessed label frame (eliminating the floating plane look), and bottom connector pin strip.
2. **Stepped 2-band plastic & rim GLSL3 shader (`cart-plastic.glsl.js`):**
   - Replaces flat `MeshLambertMaterial` with base shell + shadow band + top-left key specular + warm pointer-reactive rim light (with strict 4-color quantization in `dmg` mode).
3. **Legible holographic foil & sharper desktop viewport:**
   - Calm resting foil shimmer so cover titles (`NAIA`, `Boturini`, `Frutiger ESC`) stay 100% crisp, ramping subtly on tilt.
   - Widen carousel arc spacing (`1.15 → 1.32`), add a soft elliptical contact shadow under each cartridge, and allow desktop (`>= 1024 px`) carousel scissor rendering at `trPx = 2` for razor-sharp cover typography.

---

## 5. Implementation Phases

| Phase                        | Scope                                                                                                       | Owned Files                                                                      | Effort  |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| **A — 2D Shells**            | Per-console silhouettes, recessed bezel, hover sheen, mobile sizing                                         | `_includes/components/cartridge.html`, `assets/css/components/cartridge.css`     | ~30 min |
| **B — 3D Geometry & Shader** | Composite console meshes, stepped plastic/rim GLSL3 shader, contact shadows                                 | `assets/js/fx/scenes/carousel3d.js`, `assets/js/fx/shaders/cart-plastic.glsl.js` | ~60 min |
| **C — Foil & Sharpness**     | Resting cover legibility, wider arc spacing, crisp desktop carousel scale                                   | `assets/js/fx/shaders/foil.glsl.js`, `assets/js/fx/index.js`                     | ~30 min |
| **D — Visual & A11y QA**     | Playwright captures (`?fx=0..3` × `night`/`dmg`/`day` × `360px`/`1280px`) + `test-fx.mjs` + `test-a11y.mjs` | `tools/test-fx.mjs`                                                              | ~20 min |

---

## 6. Quick Owner Decisions Before Coding

1. **3D Desktop Sharpness:** Render the 3D carousel at **higher sharpness (`trPx = 2`)** on desktop so cover logos stay super crisp _(Recommended)_, or match the Hero's chunkier `--tr-px: 4` pixelation?
2. **2D Shell Technique:** Pure **CSS vector/bevel silhouettes** (infinitely sharp at any zoom/DPI and effortless to theme) _(Recommended)_, or bitmap `80×96` PNG-8 shell sprites?
3. **Daylight Theme Shell Color:** **Tactile dark plum/charcoal shells** (high contrast on `#F5EFE6` cream) _(Recommended)_, or classic light grey/sand handheld plastic?
