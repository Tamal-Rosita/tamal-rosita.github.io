# Draft Plan — 2D & 3D Cartridge Redesign

> **Status:** Draft plan only — awaiting owner review & approval before implementation. No cartridge CSS, sprite, or WebGL geometry files have been modified yet.

## 1. Diagnosis of Current Cartridge Visuals

From inspecting the live `redesign` build (both Tier 0/1 DOM cards and Tier 2/3 WebGL `carousel3d.js`):

### 2D Cartridges (`_includes/components/cartridge.html`, `assets/css/components/cartridge.css`)

- **Flat rectangular box:** Rendered as a CSS box with horizontal border lines (`tr-cart__grip`) while the `TR-F3` pixel-shell PNG overlays (`tr-cart__sprite`) sit at `opacity: 0` or lack distinct silhouette depth across consoles.
- **Weak platform differentiation:** Game Boy, N64, Arcade MVS, PC, and VR cartridges read too similarly at thumbnail scale (`sm`/`md`).
- **Low label framing contrast:** The 10:9 cover label sits flush with a thin inner border; no recessed molded lip, corner bevel, or subtle sheen separates artwork from plastic.
- **Tiny/weak hardware cues:** Missing iconic details (top notch, grip ribs, embossed bottom arrow, subtle metallic pin strip).

### 3D Cartridges (`assets/js/fx/scenes/carousel3d.js`, `assets/js/fx/shaders/foil.glsl.js`)

- **Plain unchamfered slab:** Currently a flat `BoxGeometry(1.0, 1.2, 0.12)` tinted a single uniform color via `MeshLambertMaterial` (`CONSOLE_SHELL_HEX`), which looks like a thick grey/purple brick in Daylight/Night.
- **Label pasted in front:** `PlaneGeometry(0.82, 0.738)` at `z = 0.061` floats slightly flat without a recessed plastic bezel, top grip grooves, or console-specific silhouette (e.g., DMG corner notch, N64 dome, MVS side stripe).
- **Harsh pixelated silhouette / jagged edges at Tier 2:** At `1/4` internal resolution (`320×200 @ 4px`), thin angled side cartridges suffer stair-stepping and harsh chromatic fringe before scaling up.
- **Lighting & shading flatness:** `AmbientLight` + single `DirectionalLight` with Lambert material produces flat faces with zero specular edge highlight or warm rim light separating the hero cartridge from neighbors.
- **No grounded contact shadow / stage:** Cartridges float in an empty void with no subtle shelf, glow halo, or drop shadow anchoring the selected game.

---

## 2. Shared Art Direction Goals

1. **Unmistakable console silhouettes:** A visitor should tell a **Game Boy**, **Arcade PCB/MVS**, **N64**, **PC Disk/Jewel**, and **VR** cartridge apart in half a second.
2. **Cohesive 2D ↔ 3D parity:** Same shell colors, grip bands, notch placement, and 10:9 recessed label proportions in both Tier 0/1 (2D) and Tier 2/3 (3D), so downgrading feels intentional rather than broken.
3. **Label art is the star:** High-contrast recessed bezel frames the game cover artwork sharply with zero muddy overlay or heavy tint.
4. **Theme-aware plastics:** Shells adapt gracefully across **Night Arcade** (deep indigo/lilac + warm highlights), **Game Boy DMG** (4-stop `#0F380F`–`#9BBC0F` greens), and **Daylight** (warm tactile matte greys/plums, never washed-out beige bricks).

---

## 3. Proposed 2D Redesign Plan (`TR-F3` / `TR-D4` polish)

1. **Activate crisp silhouettes per console (`assets/css/components/cartridge.css`):**
   - Enable distinct stepped pixel silhouettes using `clip-path` or layered `box-shadow` bevels + activate `TR-F3` PNG-8 shells where pixel-crisp:
     - **Game Boy:** classic stepped top-right corner notch, 3 molded grip ribs, recessed `10:9` window, subtle downward eject triangle at bottom.
     - **Arcade:** taller PCB/MVS block with marquee accent bar and exposed bottom contact pins (`#E2E6F3` / `#D19574`).
     - **N64:** domed/chamfered upper shoulders with subtle side grip wings.
     - **PC / Web:** sleek 3.5" floppy / jewel-case silhouette with metal shutter accent stripe.
     - **VR:** chamfered holo card with crisp coral/plate edge trim.
2. **Recessed label bezel & sheen:**
   - Add `2–3 px` inner shadow around `.tr-cart__label` so artwork sits _inside_ the plastic shell.
   - Add a subtle diagonal glossy highlight band (`linear-gradient`) on hover/selected state (`motion === 'full'` only).
3. **Card polish:**
   - Slightly increase contrast between shell surface and background (`--tr-bg-deep` drop shadow), tighten vertical padding so covers read bigger on mobile (`360px`).
4. **Direct `Play on itch.io ↗` prominence:**
   - Keep the cartridge clickable to play/inspect and pair every selected/featured card cleanly with a primary itch.io action.

---

## 4. Proposed 3D Redesign Plan (`TR-E5` v2)

1. **Replace plain `BoxGeometry` with composite per-console cartridge geometry:**
   - Build lightweight shared low-poly meshes (zero external GLTF/downloads, `< 150` tris per cart):
     - Main body with beveled/stepped outer lip (or `ExtrudeGeometry` with `bevelEnabled: false` for crisp pixel silhouettes!).
     - Raised **top grip bar** (3 horizontal molded ribs) and **recessed label frame** (label inset flush against a dark border strip so there is zero floating-plane look).
     - **Bottom gold/silver connector pins strip** visible on the front/underside lip of Arcade/Game Boy carts.
     - Console-specific top silhouettes (`gameboy` corner notch, `n64` shoulder ridges, `pc` top shutter band).
2. **Upgrade material shading (still lightweight, hand-written / zero PBR textures):**
   - Replace flat `MeshLambertMaterial` with a custom compact toon/plastic shader (or `MeshStandardMaterial`? Prefer **2-band stepped cel/specular GLSL3 shader** matching Night Arcade aesthetic and keeping zero extra textures!):
     - Base shell color + darker shadow side + crisp top-left key specular + warm rim edge aligned with pointer tilt.
     - Distinct `dmg` 4-stop palette quantization preserved.
3. **Refine holographic foil (`foil.glsl.js`):**
   - Lower resting foil intensity so game titles on covers (`NAIA`, `Boturini`, `Dani`) remain 100% legible without rainbow mud, ramping shimmer subtly on hover/tilt.
   - Clamp chromatic aberration inside the CRT post-pass specifically for crisp cartridge edges (or bypass heavy barrel/aberration inside the carousel region).
4. **Improve carousel staging & spacing:**
   - Slightly increase arc spacing (`1.15 → 1.32`) and tilt angle so neighboring cartridges frame cleanly without awkward overlapping blocks.
   - Add a soft grounded elliptical contact shadow quad directly underneath each cartridge (single instanced/shared alpha quad).
   - Bump `carousel3d` internal resolution option slightly (or let Tier 2 render the carousel scissor at `trPx = 2` on desktop `>= 1024px` while keeping Hero at `--tr-px: 4`!) so game cover titles stay sharp and readable in 3D!

---

## 5. Phased Rollout & Verification Checklist

| Phase                           | Scope                                                                                                                      | Files                                             | Estimate |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | -------- |
| **A — 2D shells**               | Per-console CSS/sprite silhouettes, recessed label bezel, hover sheen, mobile sizing                                       | `cartridge.html`, `cartridge.css`, `shells-sheet` | ~30 min  |
| **B — 3D geometry & lighting**  | Composite `ExtrudeGeometry` shells, stepped plastic shader, grip ribs, pins, recessed bezel, contact shadows               | `carousel3d.js`, new `cart-plastic.glsl.js`       | ~60 min  |
| **C — Foil & sharpness tuning** | Legible cover foil ramp, wider arc spacing, desktop crisp carousel viewport option                                         | `foil.glsl.js`, `index.js`, `crt.glsl.js`         | ~30 min  |
| **D — Visual QA**               | Playwright SwiftShader captures (`?fx=0/1/2/3`, `night`/`dmg`/`day`, `360px` & `1280px`) + `test-fx.mjs` + `test-a11y.mjs` | `tools/test-fx.mjs`                               | ~20 min  |

## 6. Owner Decisions Needed Before Coding

1. **Pixel crispness vs chunky art-pixels in 3D:** Should the 3D cartridges render at **higher sharpness (`trPx = 2` / half-art-px)** on desktop so cover logos are super crisp, or match the hero's chunkier `--tr-px: 4` aesthetic?
2. **2D shell style:** Pure CSS vector/bevel cartridges (infinitely crisp across zoom/themes) **or** activating the `TR-F3` bitmap `80×96` PNG-8 shells?
3. **Palette in Daylight theme:** Darker charcoal/plum shells (strong contrast on cream background) or warm retro grey/sand shells?
