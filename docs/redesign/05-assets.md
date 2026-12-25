# 05 — Asset Plan

> Owner: Art/Asset agents (TR-F) with the project owner for approvals. Defines **what exists, what must be made, what format, where it goes**.

## 1. Existing assets — verdicts

### 1.1 Legacy & root assets (`assets/` → `_source/legacy/` & clean exports)

| File                                                                                             | Size / dims                            | Verdict                                                                                           | Action / Wave 1 Status                                                                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tamal-rosita-logo.png` (+ copy in `assets/logo/`)                                               | 790 KB, 1024²                          | Painterly mascot on transparent bg. Keep art. Far too heavy; duplicated.                          | **Wave 1 (`TR-F2`, `TR-F6` done):** Re-exported as `assets/img/brand/mascot-tamal-{256,512,1024}.{webp,png}`; original moved to `_source/legacy/`, duplicate `assets/logo/` deleted (optimised interim PNG kept until `TR-I7`). |
| `tamal-rosita_logo_nowords.png` (+ copy)                                                         | 599 KB, 1024²                          | Same, no words.                                                                                   | **Wave 1 (`TR-F6` done):** Moved to `_source/legacy/`, duplicate deleted from `assets/`.                                                                                                                                        |
| `console-gameboy.png`                                                                            | 398 KB, 1024², pixel art with white bg | Pixel art quality OK but shown 220–320 px. Will be superseded by the cartridge/console sprites.   | **Wave 1 (`TR-F6` done):** Moved original to `_source/legacy/`; produce 128 px crisp sprite (`TR-F3`).                                                                                                                          |
| `console-n64.png`                                                                                | 368 KB, 1024²                          | Same.                                                                                             | **Wave 1 (`TR-F6` done):** Moved to `_source/legacy/` and deleted from `assets/`.                                                                                                                                               |
| `godot-icon.png`, `vrm-icon.png`                                                                 | ~790–814 KB each, 1024²                | Icons for engine categories. Engine grouping is being removed (F-03).                             | **Wave 1 (`TR-F6` done):** Moved originals to `_source/legacy/` (optimised interim PNGs kept until `TR-I7`); re-use as small platform badges (32 px, `TR-F4`).                                                                  |
| `naia.png` 160×144 (4 KB), `boturini.png` 347×312, `spr64.png` 626×470, `dani-cover.png` 630×500 | 4–443 KB                               | Real covers, mixed sizes/aspect.                                                                  | Normalise to label crops (10:9 + `cover_focus`), WebP, 1×/2× (`TR-F9`).                                                                                                                                                         |
| `chayanne.png`                                                                                   | 30×30                                  | Placeholder team portrait.                                                                        | **Wave 1 (`TR-F6` done):** Deleted `assets/chayanne.png`; `_layouts/about.html` updated (full team tiles in `TR-F4`/`TR-H3`).                                                                                                   |
| `android-chrome-*`, `apple-touch-icon.png`, `favicon.ico`                                        | –                                      | Current icon set.                                                                                 | Regenerate from final mascot, add maskable + 32/16 PNG (`TR-F7`).                                                                                                                                                               |
| `docs/concept/wip-landing-page.jpg`                                                              | 1024×512                               | Old concept; contains photos of a real person (a celebrity photo is used as a placeholder frame). | **Do not ship or reuse.** Keep as historical reference only.                                                                                                                                                                    |

### 1.2 Splash & console masters (moved to `_source/splash/` and `_source/consoles/` in Wave 1 `TR-A1` & `TR-F6`)

| File                                                   | Dims / size                                  | What it is                                                                                  | Use on site                                                                                                                                                          |
| ------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Gemini_Generated_TamalRosita-boot-splash.jpg`         | 2752×1536, 1.9 MB                            | Boot splash: night sky, grid, painted tamal, "Tamal Rosita / Game studio / tamalrosita.com" | Reference for hero look; **cropped crops** for OG image. Kept in `_source/splash/` only (not shipped raw).                                                           |
| `Gemini_Generated_TamalRosita-loading-splash.jpg`      | 2752×1536, 1.9 MB                            | Loading splash (same without "Game studio")                                                 | **Wave 1 (`TR-F6` done):** Master moved to `_source/splash/`; exported to `assets/img/console/splash-loading-{1280,640}.webp` for Console page.                      |
| `boot-logo.png`, `logo.png`                            | 1920×1080 RGBA, ~2.4 MB                      | ES theme boot/logo frames (RGBA, solid dark bg)                                             | **Wave 1 (`TR-F6` done):** Masters moved to `_source/splash/`; exported to `assets/img/console/theme-{boot,logo}.{webp,avif}` & `-640.webp` (and `TR-F2` wordmarks). |
| `Chest_logo.png`                                       | 1772×1477 RGBA (transparent)                 | **Mascot alone, transparent** — the cleanest asset for the 3D/billboard                     | **Wave 1 (`TR-A1`, `TR-F2` done):** Master moved to `_source/splash/`; exported to `assets/img/brand/mascot-tamal-{256,512,1024}.{webp,png}`.                        |
| `Back_logo.png`                                        | 3544×4371 RGBA                               | Portrait splash with wordmark + url                                                         | Master moved to `_source/splash/` (`TR-A1`); mobile/portrait source (OG vertical/story).                                                                             |
| `TamalRosita Game Studio.png`                          | 640×480                                      | Low-res stacked logo on plum bg (`≈#2B1630`)                                                | Master moved to `_source/splash/` (`TR-A1`); used by `TR-F2` wordmark exports.                                                                                       |
| `TamalRositaSplashVideo.mp4`                           | 1280×720, 10 s, 24 fps, H.264 + AAC (2.1 MB) | CRT glitch → mascot → typed "Tamal Rosita" → "Game studio" → glow                           | **Wave 1 (`TR-F6` done):** Master moved to `_source/splash/`; re-encoded muted loop to `assets/video/station-boot.{webm,mp4}` + `station-boot-poster.webp`.          |
| `*.kra` ×2                                             | ~6.9 MB each                                 | Krita masters                                                                               | Moved to `_source/` in Wave 0 (`_source/_editables/`) — **must not be published** (F-18).                                                                            |
| `GamePi_Custom_BatoceraLinux.jpg`, `yt_video_list.txt` | 6144×8160, 686 KB                            | Hardware photo & YouTube Shorts IDs                                                         | **Wave 1 (`TR-A1`, `TR-F6` done):** Masters moved to `_source/consoles/`; photo exported to `assets/img/console/gamepi-hardware-{1200,600,300}.{webp,avif}`.         |

### 1.3 itch.io profile (reference, not copied)

`https://tamalrosita.itch.io/`: theme bg `#1C0D2F`, cards `#27183A`, border `#402563`, link `#E78889`, text `#FEFEFC`, font Jersey 15, 12 px radius; header is the painted tamal on the grid. Top 15 studio games listed (see §4; bottom 6 on itch.io are external recommendations excluded per D-11). The website must feel like the same studio when someone clicks through.

## 2. Assets to produce

Legend — **Producer**: `PA` pixel-art agent/artist · `FX` WebGL agent · `ENG` frontend/scripting agent · `OWN` owner · `AU` audio. **Approval**: owner sign-off required.

### 2.1 Brand

| ID   | Asset                          | Spec                                                                                                                                                                                                                                | Producer | Appr.         | Issue  |
| ---- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------- | ------ |
| B-01 | Mascot set                     | From `Chest_logo.png`: transparent WebP 256/512/1024 + PNG; trimmed, 1 px padding, premultiplied-alpha-safe edges                                                                                                                   | ENG      | –             | TR-F2  |
| B-02 | Wordmark                       | `Press Start 2P` confirmed (D-07); crop/export lockups from `boot-logo.png`/`TamalRosita Game Studio.png` as 1×/2×/3× pixel PNG/WebP (integer scales) + SVG/CSS variants; light + dark-bg; stacked (2-line) and horizontal (1-line) | PA/OWN   | ✔ (D-07 done) | TR-F2  |
| B-03 | Mascot pixel sprite (optional) | 32×32 and 64×64, ≤ 16 colours from palette; idle (2 frames), blink, steam (4 frames)                                                                                                                                                | PA       | ✔             | TR-F2b |
| B-04 | Favicon/app icons              | SVG favicon (pixel tamal), 32/16 PNG, 180 Apple, 192/512 + maskable, `theme_color #1C0D2F`                                                                                                                                          | ENG      | –             | TR-F7  |
| B-05 | OG/Twitter cards               | 1200×630 default + per-game template (cover on grid bg + title in Jersey 15 + "Play on itch.io"), generated by `tools/make-og.mjs`                                                                                                  | ENG      | –             | TR-D6  |

### 2.2 Backgrounds & environment

| ID   | Asset                         | Spec                                                                                                         | Producer | Issue |
| ---- | ----------------------------- | ------------------------------------------------------------------------------------------------------------ | -------- | ----- |
| E-01 | Hero static (Tier 0 fallback) | Pre-render of the hero scene: 1920×1080 WebP ≤ 80 KB, plus 960×540 and 480×270 `srcset` (+ portrait 540×960) | ENG/FX   | TR-F5 |
| E-02 | Tileable starfield            | 256×256 PNG-8 tile (twinkle tile optional 2 frames) for CSS background                                       | PA       | TR-F5 |
| E-03 | Grid horizon strip            | 1920×360 WebP and CSS-gradient version                                                                       | PA/ENG   | TR-F5 |
| E-04 | Dither pattern tiles          | 4×4 Bayer tiles per theme as tiny PNG-8 data-URIs for Tier 1 backgrounds                                     | ENG      | TR-F5 |
| E-05 | CRT frame/bezel               | 9-slice frame (for Console page video + hero card) 48×48 art px                                              | PA       | TR-F4 |
| E-06 | Parallax layers (optional)    | 3 transparent layers (far stars, mid sparkles, near particles) for Tier 1 CSS parallax                       | PA       | TR-F5 |

### 2.3 UI kit (all PNG-8, authored 1×, scaled by integers)

| ID   | Asset                                       | Spec                                                                                                                                                                                                                                                                                      |
| ---- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U-01 | 9-slice panel/frame                         | 24×24 (corner 6): night, dmg, day variants (or recolour via `mask-image` + `background-color: var(--tr-border)` — preferred, one file)                                                                                                                                                    |
| U-02 | Buttons                                     | normal/hover/pressed/disabled states as CSS (border + bevel) — sprite only for the arrow/chevron icons                                                                                                                                                                                    |
| U-03 | Icon set (16×16, mono, `mask-image`-tinted) | home, games, console, about, language, sound on/off, options (gear), close, external-link, play ▶, back, left/right arrows, trophy, coin, star, share, copy, search, filter, controller, keyboard, touch, itch.io, instagram, tiktok, github, mail, GB, arcade, browser, PC, VR, jam, new |
| U-04 | Cursors                                     | pixel hand (normal/press) 16×16                                                                                                                                                                                                                                                           |
| U-05 | Button-hint glyphs                          | D-pad, A, B, START, SELECT (16×16)                                                                                                                                                                                                                                                        |
| U-06 | Badge ribbons                               | `NEW`, `JAM`, `WEB`, `GB`, year chip templates                                                                                                                                                                                                                                            |
| U-07 | Trophy icons                                | 8 × 24×24 (first boot, theme hopper, cart collector, night owl, konami, high scorer, explorer, completionist)                                                                                                                                                                             |

### 2.4 Cartridges & consoles

| ID   | Asset             | Spec                                                                                                                                                                                                                        | Issue      |
| ---- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| C-01 | Cartridge shells  | `gameboy`, `arcade`, `n64`, `pc`, `vr`, `generic` — front-view sprites ~80×96 art px with a **transparent label window** (10:9) so covers composite via CSS/WebGL; plus side-view strip for 3D thickness; per-shell palette | TR-F3 / D4 |
| C-02 | Console sprites   | Game Boy (DMG), the studio's Pi handheld (front, 3/4), arcade cabinet silhouette                                                                                                                                            | TR-F3      |
| C-03 | Platform badges   | 32 px icons for GB, Browser, Arduboy, PC (Godot), VR/VRM, Jam                                                                                                                                                               | TR-F4      |
| C-04 | Cover label crops | per-game `cover.webp` 320×288 (2×) + 160×144 (1×), `cover_focus`                                                                                                                                                            | TR-F9      |
| C-05 | Per-game OG cards | auto-generated                                                                                                                                                                                                              | TR-D6      |

### 2.5 Characters / team

| ID   | Asset                                                                                                 | Spec                                                                                                                                                                                                              | Producer | Issue         |
| ---- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------- |
| T-01 | Team portraits ×4 (members in `_data/team.yml`; collaborators in `collaborations.yml` stay text-only) | Owner provided `assets/team/character_portrait.png` (64×64) + `character_spritesheet.png` (288×240, 6×5 of 48×48 frames) for their own card (D-24); use palette-tinted silhouette avatars for the other 3 members | PA + OWN | TR-F4 / TR-C7 |
| T-02 | Collaborator logos (optional)                                                                         | 1-bit/mono version                                                                                                                                                                                                | OWN      | –             |

### 2.6 Console (hardware) showcase

| ID   | Asset                                      | Spec                                                                                                                                                                                                                                         | Producer  | Issue         |
| ---- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------- |
| H-01 | Photos/renders of the Raspberry Pi console | Provided in Wave 0 (`assets/consoles/GamePi_Custom_BatoceraLinux.jpg`, 6144×8160, 686 KB): move master to `_source/consoles/`, export WebP 1200/600/300 (+ AVIF) in TR-F6; plus 3 YouTube Shorts (`yt_video_list.txt` → `_data/console.yml`) | OWN / ENG | TR-F6 / TR-H4 |
| H-02 | EmulationStation theme screenshots         | `boot-logo.png`, `logo.png`, and `Gemini_Generated_*` splash frames converted to WebP ≤ 120 KB each; optional additional ES menu screenshots                                                                                                 | OWN / ENG | TR-F6 / TR-H4 |
| H-03 | Station boot clip                          | from `TamalRositaSplashVideo.mp4`: 720p→540p WebM (VP9) + MP4 (H.264), muted, loop, ≤ 600 KB each, poster WebP                                                                                                                               | ENG       | TR-F6         |

### 2.7 Sound (optional)

| ID   | Asset                  | Spec                                      | Producer | Issue |
| ---- | ---------------------- | ----------------------------------------- | -------- | ----- |
| S-01 | Synth SFX set          | generated in code (WebAudio), no files    | ENG      | TR-F8 |
| S-02 | Optional chiptune loop | OGG ≤ 300 KB, 30–60 s loop; licence clear | AU/OWN   | D-10  |

## 3. Optimisation pipeline (all agents follow this)

1. **Masters** → `_source/` (never published). Name: `<area>-<name>-master.<ext>`.
2. **Tooling** → `tools/optimize-images.mjs` using `sharp` (npm, dev-only). Fallbacks if `sharp` unavailable: `magick` (`-strip -quality 82`), `avifenc`, `cwebp`. Script reads `tools/assets.manifest.json` (source → outputs/sizes/format) so exports are reproducible.
3. **Rules:**
   - Painterly/photo: WebP q80 (+ AVIF q50 for hero/console photos); max long edge = largest displayed size × 2.
   - Pixel art: **lossless** PNG-8 (indexed, ≤ 16 colours where possible) _or_ lossless WebP; export 1× only, scale in CSS/GL.
   - Always set `width`/`height`; provide `srcset` with 1×/2×.
   - Strip metadata. Budget each hero/LCP image ≤ 80 KB; each other image ≤ 60 KB (documented exceptions).
4. **Palette discipline:** `magick in.png +dither -remap palettes/<theme>.png out.png`. Palette PNGs live in `tools/palettes/`.
5. **Video:** `ffmpeg -i in.mp4 -an -vf scale=-2:540,fps=24 -c:v libvpx-vp9 -b:v 0 -crf 38 out.webm` and H.264 `-crf 30 -movflags +faststart`. Always `muted loop playsinline preload="none"` with poster; lazy-load when near viewport; never autoplay with sound; respect reduced motion (show poster).
6. **Fonts:** `pyftsubset`/`glyphhanger` (or `fonttools` via `pip`) → `woff2_compress`; unicode ranges listed in `assets/fonts/README.md`.
7. **Checks:** CI-less → `tools/check-assets.mjs` fails if any file in `assets/` > 250 KB (except allowlist) or any `.kra/.psd/.aseprite/.mp4>1MB` is present (run in TR-I1, documented in `09-maintenance.md`).
8. **Licensing log:** `assets/CREDITS.md` records every third-party asset (font, SFX, model, texture) with author, URL, licence. Game-specific credits stay in the game's Markdown.

## 4. Catalog seed (for TR-D1) — from itch.io, 2026-12-09

> Descriptions are verbatim from itch.io and **owner must confirm** year, engine, platform, jam, featured flag, languages and whether each should have its own page or link out. Already on the site: ✔.

| #   | Title                                 | itch description                                                                                                        | On site | Probable platform/engine (verify)             |
| --- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------- |
| 1   | Frutiger Escape                       | Escape from the Frutiger Aero horrors in this 2000s corporate combat simulator.                                         | –       | PC/Web (Godot Engine)                         |
| 2   | Flappy BACON-A-TOR                    | Flappy bird but with a eggy baconator                                                                                   | –       | Web/Mobile (Unity Engine)                     |
| 3   | Supermassive Whitehole                | Seize some space capital before the supermassive whitehole catches you! Arduboy game for the 1-BIT JAM 14               | –       | **Arduboy**, jam 1-BIT JAM 14 (Arduino, C++)  |
| 4   | NAIA                                  | Aventura prehistórica en la península de Yucatán hecha en GB Studio. MGWJ 2026: Conservación del Patrimonio Subacuático | ✔       | **Game Boy** (GB Studio), jam MGWJ 2026       |
| 5   | Dani: Mi Verdad – Episodio 0 (Piloto) | Episodio 0 (Piloto): Detrás del Telón. Novela visual 3D con temática de Día de Muertos y Panteones.                     | ✔       | PC/Web (Godot Engine / VRM)                   |
| 6   | El Tesoro de Boturini                 | Aventura gráfica hecha en GB Studio para la Mini Game Work Jam 2025: Conservación de Patrimonio Documental              | ✔       | **Game Boy** (GB Studio), jam MGWJ 2025       |
| 7   | Dope Me Laugh                         | GGJ 2024 "Make me laugh"                                                                                                | –       | Web (Godot Engine) Jam (GGJ 2024)             |
| 8   | Dye my Roots HEX                      | GGJ 2023 – Help Ms Kelly to fade non-dyed hair roots.                                                                   | –       | RaspberryPi/Web (Godot Engine) Jam (GGJ 2023) |
| 9   | Super Penguin Rescue 64               | Rescue baby penguins thrown uncarefully from a cliff                                                                    | ✔       | RaspberryPi/Web (Godot), N64-style 3D         |
| 10  | Lost in the Deep                      | GGJ 2021 – Back to the surface… if you can.                                                                             | –       | PC (Unity Engine) Jam (GGJ 2021)              |
| 11  | BOOM! Destroy Planets                 | Funny outer space musical memory game                                                                                   | –       | Web/Mobile (Unity)                            |
| 12  | Lighter                               | GGJ 2019 – Home is where light is… light it up!                                                                         | –       | Web/PC (Unity) Jam (GGJ 2019)                 |
| 13  | Godot VRM Viewer                      | A VRM model viewer based on the V-Sekai plugin for Godot game engine.                                                   | –       | PC/Web Tool (Godot)                           |
| 14  | Mañitas (Early Access)                | Mañitas: cazador de fantasmas                                                                                           | –       | PC/Consoles (Unity)                           |
| 15  | Chicken Flu!                          | GGJ 2018                                                                                                                | –       | PC (Unity) Jam (GGJ 2018)                     |

All 15 studio covers are staged locally (`14` in `_source/covers/` + `assets/naia.png`); TR-F9 normalises them to 10:9 WebP labels (some itch thumbnails are 315×250 interim covers until originals are swapped in). Bottom 6 itch.io entries are external studio recommendations and excluded from the catalog per D-11.

## 5. Placeholder policy

While owner assets (H-01, H-02, T-01) are pending, agents use **clearly marked placeholders** (`placeholder-*.webp` with a diagonal "PLACEHOLDER" stripe, in palette) and register them in `docs/redesign/placeholders.md`. TR-I5 fails if any placeholder remains at cutover without owner waiver.
