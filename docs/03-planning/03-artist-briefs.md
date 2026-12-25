# 03 — Studio Artist Briefs (Press-Kit Logos & Mascot Masters)

> **Ready-to-share briefs for Tamal Rosita's visual artists.** Each section below is self-contained so you can forward §1 directly to **David Astronomo** and §2 directly to **Sakbe Corona**.

---

## 1. Brief for David Astronomo — Minimalist Monochrome Press-Kit Logos (Black / White + Transparency)

### 1.1 Why We Need These Logos

Right now we have our chunky retro pixel wordmark and our full-color hand-painted tamal mascot, which look great on our Night Arcade Hero — **but we are missing clean, minimalist 1-color (pure black or pure white) transparent logos** that work everywhere else:

- **Press & Media (`/press/` & `tamal-rosita-press-kit.zip`):** Journalists, streamers, and festival organizers always expect clean white-on-transparent and black-on-transparent vector/PNG logos they can drop onto any dark or light layout.
- **Game Boot & Intro Screens:** Minimalist studio splash marks across Godot, Unity, GB Studio (1-bit!), and Arduboy (1-bit OLED!) builds.
- **Partner, Jam & Academic Credits:** Clean monochrome lockups alongside institutional/event logos (INAH, UNAM, Global Game Jam, festival flyers, pitch decks).
- **Tamal Station Hardware & Merch:** 1-color stencils for 3D-printed / laser-etched console shells, PCB silkscreen masks, stickers, T-shirts, and business cards.
- **Video & Social Watermarks:** Crisp corner bugs on YouTube trailers, Shorts, TikTok clips, and itch.io banners.

### 1.2 Visual Direction

- **Minimalist, unmistakable, strictly 1-color (`#FFFFFF` or `#000000`):** Zero gradients, zero drop shadows, zero gray mid-tones, and zero semi-transparent background matting — pure solid shape + clean alpha transparency (negative space defines the folds of the corn husk, tamal, and plate).
- **Recognizable from `24 px` up to print poster size:** Line weights and negative-space gaps should be bold and clean enough that the mark never clogs up when scaled down to a tiny video watermark, Arduboy OLED screen, or PCB silkscreen.
- **Brand continuity:** Harmonizes with Tamal Rosita's identity (our signature tamal silhouette + studio name) while translating it into a timeless flat vector mark.

### 1.3 Deliverables Checklist for David Astronomo

Please export every lockup below in **both Pure White (`#FFFFFF` on transparent)** and **Pure Black (`#000000` on transparent)**:

- [ ] **1. Horizontal Lockup (`Emblem + "Tamal Rosita"` / optional `"Game Studio"`):**
  - Best for website press headers, sponsor/festival bars, and trailer lower-thirds.
- [ ] **2. Stacked / Vertical Lockup (`Emblem` above `"Tamal Rosita"`):**
  - Best for game startup splash screens, posters, and square social cards.
- [ ] **3. Minimalist Emblem / Icon Only (no text):**
  - Simplified 1-color tamal mark in a balanced `1:1` square bounding box — usable as a watermark, sticker die-cut, hardware shell badge, and 1-bit console boot icon.
- [ ] **4. Minimalist Wordmark Only (no emblem):**
  - Clean vector typography lockup for tight horizontal spaces where the mascot is already shown nearby.

### 1.4 Technical Specs & Naming Convention

- **Vector Masters (Required):** Clean **`SVG`** (outlined paths — no live font dependencies, merged boolean shapes, tight `viewBox` with ~8–10% safe clear-space) + editable source (`.ai`, `.afdesign`, `.svg`, or `.eps`/`.pdf`).
- **Transparent Raster Exports (Required):** Straight-alpha RGBA **`PNG`** (transparent background, crisp anti-aliased outer edges with zero white/black fringe) at **`2048 px`** wide (high-res print/video) and **`1024 px`** wide (web/press):
  ```text
  tamal-rosita-logo-horiz-white.svg      tamal-rosita-logo-horiz-black.svg
  tamal-rosita-logo-horiz-white-2048.png tamal-rosita-logo-horiz-black-2048.png
  tamal-rosita-logo-stacked-white.svg    tamal-rosita-logo-stacked-black.svg
  tamal-rosita-logo-stacked-white-2048.png tamal-rosita-logo-stacked-black-2048.png
  tamal-rosita-mark-white.svg            tamal-rosita-mark-black.svg
  tamal-rosita-mark-white-1024.png       tamal-rosita-mark-black-1024.png
  tamal-rosita-wordmark-white.svg        tamal-rosita-wordmark-black.svg
  ```
- **Where developers will integrate them:**
  - Vector/high-res masters → `_source/brand/press-logos/`
  - Downloadable web cards on `/press/` (`_layouts/press.html`) → `assets/img/brand/`
  - Bundled inside `assets/downloads/tamal-rosita-press-kit.zip`

---

## 2. Brief for Sakbe Corona — Tamal Mascot Master Format & Multi-Surface Exports

### 2.1 Why Mascot File Format Matters on the Website

Our painted tamal mascot (`assets/img/brand/mascot-tamal-*`) now powers **five distinct technical surfaces**, so the master export format directly determines how crisp it looks:

1. **WebGL2 GPU Billboard vs. Static HTML `<picture>`:** At Tier `2/3` (`assets/js/fx/scenes/mascot.js`), the mascot is uploaded as a **WebGL2 GPU texture** composited over the animated starfield, horizon grid, and CRT scanline shader. Pre-matted dark or light edge pixels create glowing halos during GPU mipmapping. **Clean straight-alpha RGBA** from the layered painting eliminates edge fringes completely.
2. **Three-Theme Legibility (`Night Arcade`, `Game Boy DMG`, `Daylight`):** The mascot pops on dark purple (`Night Arcade`), needs clean outer definition against warm cream paper (`Daylight`), and maps to 4 olive shades in `DMG` mode. Separated layers let us tune rim contrast per theme without repainting.
3. **Extreme Scale Range (`16×16` favicon → `320 px` Hero → `1200×630` Open Graph card → `512×512` PWA icon):** Painterly detail shines on the Hero and Discord OG cards, whereas `16×16` and `32×32` browser tabs benefit from a dedicated crisp pixel-art mini-mascot.
4. **Interactive Polish:** Keeping any drop shadow or steam on a separate toggleable layer lets CSS and WebGL cast dynamic glow and steam particles cleanly (and supports fun expression swaps when visitors click/boop the mascot!).

### 2.2 Deliverables Checklist for Sakbe Corona

- [ ] **1. High-Res Layered Master (`.kra`, `.psd`, or `.clip`):**
  - Square **`2048×2048 px`** canvas (sRGB, 300 DPI) with ~10% transparent padding around the silhouette so nothing clips in rounded/icon crops.
  - Separate layers for: **(a) lineart**, **(b) flat base fills**, **(c) painterly shading/highlights**, and **(d) plate / drop shadow** on its own toggleable layer.
- [ ] **2. Clean Straight-Alpha PNG Master (`2048×2048`):**
  - Transparent background (shadow layer turned off or cleanly alpha-isolated) with zero stray brush specks outside the silhouette.
- [ ] **3. Pixel-Art Companion Decision (`D-02b`):**
  - _(Recommended Hybrid)_ Keep the **hand-painted mascot** as the signature Hero & Open Graph centerpiece, and create a matching **`32×32` / `64×64` pixel-art mini-tamal** (`.aseprite` + PNG) for tiny favicons, Game Boy DMG mode, and UI badges — **or** confirm keeping the painted mascot everywhere.
- [ ] **4. Daylight Edge Contrast Approval:**
  - Confirm whether a subtle dark-plum outer stroke (`#150E28`) or soft warm rim shadow looks best when the mascot appears on the `#F5EFE6` `Daylight` background.
- [ ] **5. Optional Reaction Pose (Stretch):**
  - 1–2 quick expression swaps on the exact same `2048×2048` alignment (e.g., happy/blush reaction when booped on the Hero, dizzy/sleepy tamal for the `404` page).
