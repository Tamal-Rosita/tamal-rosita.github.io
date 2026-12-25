# 02 — 2D & 3D Physical Media & Cartridge Redesign Plan (Next Up — `v0.5.0`)

> **Status:** `#1` next implementation priority on the [v0.4.0 → v1.0.0 roadmap](01-roadmap-v0.4-to-v1.0.md). Expanded to support **diverse physical media** (Cartridges, CDs/Discs, Cassettes, Floppy/Magnetic Disks, Vinyl) AND **custom per-game `.glb` 3D models** (starting with *El Tesoro de Boturini*).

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

## 2. Shared Art Direction Goals (Multi-Media Physical Shells)

Not every Tamal Rosita game is a cartridge — PC, Web, VR, and musical games deserve authentic physical formats that fit their identity:

1. **Diverse Physical Media Silhouettes:**
   - **Game Boy / Arduboy Cartridge:** Classic stepped top-right corner notch, 3 molded grip ribs, recessed `10:9` label well, bottom eject triangle.
   - **N64 / Console Cartridge:** Domed/chamfered upper shoulders with side grip grooves.
   - **Arcade PCB / MVS Cartridge:** Tall industrial block with marquee accent strip & bottom contact pins.
   - **CD / Jewel Case (PC, 3D Visual Novels, Early Access):** Clear jewel-case spine + circular optical disc peek (`Dani: Mi Verdad`, `Frutiger Escape`, `Mañitas`).
   - **Floppy / Magnetic Disk (Web Prototypes & Tools):** 3.5" diskette silhouette with metallic shutter slide (`Godot VRM Viewer`, `Dye my Roots HEX`).
   - **Audio Cassette / Vinyl Sleeve (Musical & Rhythm Games):** Retro cassette shell or square vinyl sleeve with peeking record (`BOOM! Destroy Planets`).
2. **Custom External `.glb` 3D Models (e.g. *El Tesoro de Boturini*):**
   - `assets/js/fx/scenes/carousel3d.js` currently creates procedural `BoxGeometry` meshes at lines `147–170`.
   - We will support an optional `model: /assets/models/<slug>.glb` front-matter field (loaded lazily via `GLTFLoader` from `three/examples/jsm/loaders/GLTFLoader.js`, keeping `three` + `GLTFLoader` under the `200 KB gz` cap via `esbuild` tree-shaking) so bespoke sculpted models like *El Tesoro de Boturini* load directly while other games use their procedural media shell.
3. **Cohesive 2D ↔ 3D parity & 3-Theme harmony:** Same proportions and theme-aware materials across **Night Arcade**, **Game Boy DMG**, and **Daylight**, with cover artwork always crisp and legible.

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
