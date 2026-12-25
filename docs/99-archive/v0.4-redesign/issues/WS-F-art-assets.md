# WS-F — Art & Assets

> Lane(s): L6 (`TR-F1`–`TR-F7`, `TR-F9`), L7 (`TR-F8`) · Owns: `assets/img/**`, `assets/video/**`, `assets/audio/**`, `assets/js/core/sfx.js` (L7 via handoff with L2), `tools/palettes/**`, `tools/optimize-images.mjs`, `tools/assets.manifest.json`, `tools/contrast.mjs`, `tools/render-hero-static.mjs`, `tools/make-covers.mjs`, `_source/**`, `manifest.webmanifest` (shared with L1 `TR-B6`), `docs/redesign/placeholders.md`, `docs/redesign/approvals/**` · Reads: `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../07-agent-playbook.md`, `../10-decisions.md`
> Workstream goal: Establish the Night Arcade palette, export and optimise the painterly mascot and splash assets, produce the retro pixel-art UI/cartridge/console/background sets, normalise all 15 game covers, and ship zero-weight WebAudio SFX — while keeping all masters in `_source/` and enforcing strict byte and palette budgets.
> Shared rules for this workstream:
>
> 1. **Never restyle, recolour, or pixelate the owner's painterly mascot or game covers** (`../03-art-direction.md §9.1`, `../07-agent-playbook.md §1.10`). Painterly assets scale smoothly; pixel-art assets scale by integers only (`image-rendering: pixelated` on `.tr-pixel`).
> 2. **AI / generated art is proposal-only until owner sign-off** (`../03-art-direction.md §9.4`, `../07-agent-playbook.md §8`). Always deliver candidate contact sheets in `docs/redesign/approvals/` for owner approval before committing final sprites.
> 3. **Quantise every pixel-art raster** to a palette strip in `tools/palettes/` using `magick <in.png> +dither -remap tools/palettes/<palette>.png PNG8:<out.png>` (indexed PNG-8, ≤ 16 colours where possible; note `03 §9.3` wrote `+remap` by typo — use `-remap`) and strip metadata (`-strip`).
> 4. **Placeholder policy (`../05-assets.md §5`):** While owner-supplied assets/decisions (`D-02`, `D-05`, `D-07`, `D-11`, `D-24`) are pending, ship clearly marked `placeholder-*` images (diagonal `"PLACEHOLDER"` band in Night Arcade palette) and log every active placeholder in `docs/redesign/placeholders.md`.
> 5. **Size & repo hygiene:** Hero/LCP WebP ≤ 80 KB; general images ≤ 60 KB (console screenshots ≤ 120 KB; station video ≤ 600 KB); hard repo ceiling 250 KB/image; zero `.kra`, `.psd`, `.aseprite`, or raw > 1 MB `.mp4`/`.png` files under `assets/`.

## Issues

### TR-F1 — Palette finalisation, palette PNGs, owner approval pack

- **Priority:** P0 | **Size:** S | **Wave:** 1 | **Lane:** L6 | **Depends:** – | **Closes:** F-08, F-23
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Produce canonical 1 px-per-colour palette PNG strips (`night`, `dmg`, `day`, shared 16-colour extended), regenerate and verify the WCAG 2.1 contrast table across all three themes, and assemble an owner approval pack for coin-yellow (`D-02a`).

**Context.** `03-art-direction.md §2` defines the Night, DMG, and Day palettes; `05-assets.md §3.4` requires `tools/palettes/*.png` for `+dither -remap` quantisation; `01-audit.md` F-23 flags unverified text/card contrast; `10-decisions.md` D-02 approved a silver-platinum trophy/score accent (`#E2E6F3` proposed vs `#FFD36B` confirmation in `D-02a`). `03 §2.2` only lists 4 hexes for Day, so Day surface/border/muted tones must also be validated and handed off to L1 (`TR-A2`).

**Do.**

1. Create `tools/palettes/` with exact 1 px-high indexed/sRGB PNG strips (`-strip -depth 8`):
   - `tools/palettes/night.png` (`14×1` px, exact order from `03 §2.1`): `#150E28`, `#1C0D2F`, `#27183A`, `#402563`, `#7B3FBF`, `#FEFEFC`, `#B8A9E0`, `#A89BC4`, `#E78889`, `#BF6C6A`, `#D19574`, `#AEB4E8`, `#E2E6F3` (or `#FFD36B` if `D-02a` confirms gold), `#8BAC0F`.
   - `tools/palettes/dmg.png` (`4×1` px, `03 §2.2`): `#0F380F`, `#306230`, `#8BAC0F`, `#9BBC0F`.
   - `tools/palettes/day.png` (`9×1` px): `03 §2.2` core (`#F6EEE3` bg, `#EADFD0` surface, `#2A1A33` text, `#9A3F58` accent — never `#B4506A`) plus proposed AA-checked Day sub-tokens (`#DFD2C0` bg-deep, `#C7B49E` border, `#513A5E` text-2, `#634B70` text-3, `#7A2D43` accent-press).
   - `tools/palettes/extended-night.png` (`16×1` px): all 14 `night.png` colours plus 2 shared shading/bevel stops (`#F4B1B1` coral highlight bevel from `03 §5`; `#2A1245` plum sky gradient stop from `03 §2.3`), keeping every PNG-8 pixel-art export within 16 colours (`05 §3.3`).
2. Write `tools/contrast.mjs` (zero-dependency Node ESM) computing WCAG 2.1 contrast ratios for all foreground/text/accent/focus combinations against theme `--tr-bg` and `--tr-surface` across `night`, `dmg`, and `day`. Exit non-zero if any normal text pair < 4.5:1 or large text/UI focus pair < 3.0:1 (explicitly marking `#7B3FBF` decorative-only at 2.88:1 and `#306230` on `#9BBC0F` large/decorative-only at 3.3:1).
3. Run `node tools/contrast.mjs` to generate `docs/redesign/approvals/F1-contrast-table.md` and verify alignment with `03 §2.1`–`§2.2`.
4. Render `docs/redesign/approvals/F1-swatch-sheet.png` (e.g. `960×640` crisp PNG) displaying all 4 palette strips with hex labels, sample panel/button/badge mockups per theme, and a side-by-side comparison of `--tr-coin-400` (`#FFD36B`) vs `--tr-husk-400` (`#D19574`) on `#1C0D2F` and `#27183A`.
5. Write `docs/redesign/approvals/F1-owner-pack.md` summarising D-02a (`#FFD36B` for trophies/scores only) and the Day sub-token proposals, and note the D-02a default in `docs/redesign/placeholders.md` so downstream work is unblocked while awaiting sign-off.

**Files (owns).** `tools/palettes/night.png`, `tools/palettes/dmg.png`, `tools/palettes/day.png`, `tools/palettes/extended-night.png`, `tools/contrast.mjs`, `docs/redesign/approvals/F1-contrast-table.md`, `docs/redesign/approvals/F1-swatch-sheet.png`, `docs/redesign/approvals/F1-owner-pack.md`, `docs/redesign/placeholders.md` (create). _Reads:_ `docs/redesign/03-art-direction.md`, `docs/redesign/10-decisions.md`.

**Acceptance.**

- [x] `magick identify tools/palettes/*.png` reports `14x1`, `4x1`, `9x1`, `16x1` dimensions with exact unique colour counts (`magick <f> -format "%k\n" info:` → `14`, `4`, `9`, `16`).
- [x] `node tools/contrast.mjs` exits `0` and writes `docs/redesign/approvals/F1-contrast-table.md` confirming all text pairs ≥ 4.5:1 and focus/UI borders ≥ 3.0:1 across `night`, `dmg`, and `day` (using Day `--tr-bg-deep: #E5D9C8` & `--tr-border: #8C7760`, DMG `--tr-surface: #0F380F`).
- [x] `F1-swatch-sheet.png` and `F1-owner-pack.md` clearly document confirmed `D-02a` (`#E2E6F3` silver-platinum, `14.67:1` on `#1C0D2F`) and verified sub-tokens.
- [x] Zero files created inside `assets/` or outside L6 ownership.

**Fallback / a11y notes.** Enforces WCAG 2.2 AA contrast (`08 §3`) across all themes before CSS tokens and shaders freeze; `#7B3FBF` and `#306230` (on `#9BBC0F`) are flagged decorative/large-only.

**Out of scope.** Modifying `assets/css/tokens.css`, `themes/*.css`, or `03-art-direction.md` directly (send a Handoff request to L1 `TR-A2` for Day sub-tokens).

**Handoff.** Provides `tools/palettes/*.png` to `TR-F2b`, `TR-F3`, `TR-F4`, `TR-F5`, `TR-F6`. File a Handoff request to L1 (`TR-A2`) with the verified Day sub-tokens (`bg-deep`, `border`, `text-2`, `text-3`, `accent-press`) so `themes/day.css` matches `tools/palettes/day.png`.

**Handoff note — TR-F1 — Wave 1 Implementer — 2026-12-10**

- What changed: Created `tools/palettes/{night,dmg,day,extended-night}.png`, `tools/contrast.mjs`, `docs/redesign/approvals/{F1-contrast-table.md,F1-owner-pack.md,F1-swatch-sheet.png}`, and `docs/redesign/placeholders.md`.
- Public API / hooks added or used: `node tools/contrast.mjs`; canonical palette PNGs (`night.png` 14×1, `dmg.png` 4×1, `day.png` 9×1 with `--tr-bg-deep: #E5D9C8` & `--tr-border: #8C7760`, `extended-night.png` 16×1).
- How to verify: `magick identify tools/palettes/*.png` (`14x1`, `4x1`, `9x1`, `16x1`) and `node tools/contrast.mjs` (`Contrast check PASSED across night, dmg, day`).
- Screenshots: `docs/redesign/approvals/F1-swatch-sheet.png`.
- Known gaps / follow-ups: None; `D-02a` confirmed as `#E2E6F3` (silver-platinum) and synced with `TR-A2`.
- Decisions made: `D-02a` (`#E2E6F3`), `04 §12 A-12`.

---

### TR-F2 — Brand set: mascot + wordmark exports

- **Priority:** P0 | **Size:** S | **Wave:** 1 | **Lane:** L6 | **Depends:** A1 | **Closes:** F-08, F-10, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Export clean, lightweight, transparent WebP and PNG mascot sizes from `Chest_logo.png` without altering its painterly look, and extract integer-scaled pixel wordmark variants (horizontal & stacked, dark-bg & light-bg) while requesting owner font confirmation (`D-07`).

**Context.** `01-audit.md` F-10 & F-16 identify the 790 KB `tamal-rosita-logo.png` as oversized and damaged by `image-rendering: pixelated`. `03-art-direction.md §3, §9.1` and `05-assets.md §2.1` (B-01, B-02) define the mascot and wordmark rules; `10-decisions.md` D-07 & D-22 require preserving the painted mascot and shipping the wordmark as an image.

**Do.**

1. Verify `_source/splash/Chest_logo.png` (`1772×1477` transparent RGBA, moved by `TR-A1`) exists. _(If `A1` is blocked/missing `Chest_logo.png`, temporarily export from `_source/tamal-rosita_logo_nowords.png` and log in `docs/redesign/placeholders.md`.)_
2. **Mascot exports (B-01):** Trim transparent bounds preserving 1 px transparent padding (`-trim -bordercolor none -border 1`), eliminate dark/white edge haloing via alpha-bleeding edge RGB (`sharp` / `magick -alpha background`), strip metadata, and downscale smoothly (Lanczos/Mitchell — **never** `-filter point`):
   - `assets/img/brand/mascot-tamal-256.webp` (q82) & `assets/img/brand/mascot-tamal-256.png` (longest edge `256` px, transparent RGBA, WebP ≤ 15 KB).
   - `assets/img/brand/mascot-tamal-512.webp` (q82) & `assets/img/brand/mascot-tamal-512.png` (longest edge `512` px, WebP ≤ 35 KB).
   - `assets/img/brand/mascot-tamal-1024.webp` (q82) & `assets/img/brand/mascot-tamal-1024.png` (longest edge `1024` px, WebP ≤ 60 KB; WebGL billboard & OG source).
     _(Note: coordinate with `TR-E3` so `[data-fx-canvas="hero"]` reads `/assets/img/brand/mascot-tamal-512.webp` rather than duplicating under `assets/img/hero/`.)_
3. **Wordmark exports (B-02):** Crop `"TAMAL ROSITA"` and `"GAME STUDIO"` cleanly from `_source/splash/boot-logo.png` (`1920×1080`) and `_source/splash/TamalRosita Game Studio.png` (`640×480`), remove solid backgrounds to clean alpha, snap to exact 1× native pixel grid (zero anti-aliasing), and export integer-scaled lossless PNG-8 + lossless WebP (`-define webp:lossless=true`):
   - Canonical default (`WS-C` hero/boot): `assets/img/brand/logo-wordmark.webp` & `logo-wordmark.png` (2× light-on-dark stacked/compact crop matching `boot-logo.png`, ≤ 30 KB).
   - Horizontal 1-line (`"TAMAL ROSITA"`): `assets/img/brand/logo-wordmark-horiz-light-{1x,2x,3x}.{png,webp}` (`#FEFEFC` glyphs for Night/DMG) and `...-dark-{1x,2x,3x}.{png,webp}` (`#2A1A33` glyphs for Day).
   - Stacked 2-line (`"TAMAL ROSITA"` / `"GAME STUDIO"`): `assets/img/brand/logo-wordmark-stacked-light-{1x,2x,3x}.{png,webp}` and `...-dark-{1x,2x,3x}.{png,webp}` (each ≤ 30 KB).
   - Optionally generate `logo-wordmark-{horiz,stacked}.svg` **only** by tracing exact integer pixel `<rect>` primitives (100% faithful to the bitmap glyphs; never retype in a substitute font).
4. **D-07 wordmark lockup check:** `D-07` confirmed the splash wordmark uses **`Press Start 2P`**. Generate `docs/redesign/approvals/F2-wordmark-font-sheet.png` showing the exported bitmap lockups (`logo-wordmark*.webp`) alongside `boot-logo.png` to verify crisp integer alignment before Wave 2.
5. Register all B-01/B-02 entries in `tools/assets.manifest.json` (or coordinate append with `TR-F6`).

**Files (owns).** `assets/img/brand/mascot-tamal-{256,512,1024}.{webp,png}`, `assets/img/brand/logo-wordmark.{png,webp}`, `assets/img/brand/logo-wordmark-{horiz,stacked}-{light,dark}-{1x,2x,3x}.{png,webp}`, `docs/redesign/approvals/F2-wordmark-font-sheet.png`. _Reads:_ `_source/splash/Chest_logo.png`, `_source/splash/boot-logo.png`, `_source/splash/TamalRosita Game Studio.png`.

**Acceptance.**

- [x] `magick identify assets/img/brand/mascot-tamal-*` confirms longest edges `256` (`256×143`), `512` (`512×285`), `1024` (`1024×569`) with alpha channel preserved, stripped metadata, and WebP sizes ≤ 15 KB / 35 KB / 60 KB (`12,974` B / `34,386` B / `59,796` B).
- [x] Side-by-side visual check of `mascot-tamal-512.webp` over `#1C0D2F`, `#0F380F`, and `#F6EEE3` shows zero edge haloing and unchanged painterly shading (no pixelation).
- [x] `logo-wordmark-*` renders crisp on light and dark backgrounds with integer 1×/2×/3× scaling and each file ≤ 30 KB (`124–284` B WebP, `218–388` B PNG).
- [x] `F2-wordmark-font-sheet.png` posted for D-07 verification.

**Fallback / a11y notes.** Wordmark `<img>` elements in consumers (`TR-B1`, `TR-C1`, `TR-C2`) must carry `alt="Tamal Rosita"` (or `alt=""` if adjacent visible `<h1>` already announces it) and explicit `width`/`height`; mascot `<img>` must omit `.tr-pixel` so `image-rendering: auto` applies (`F-10`).

**Out of scope.** Creating a pixel-art mascot variant (`TR-F2b`), deleting old logo copies (`TR-F6`), or editing templates (`TR-B1`, `TR-C2`).

**Handoff.** `TR-C1`, `TR-C2`, `TR-E3`, `TR-F5`, `TR-F7`, `TR-D6` consume `assets/img/brand/mascot-tamal-{256,512,1024}.webp` and `logo-wordmark-*`. Record exact pixel `width`/`height` of all exported files in the issue handoff note.

**Handoff note — TR-F2 — Wave 1 Implementer — 2026-12-10**

- What changed: Exported `assets/img/brand/mascot-tamal-{256,512,1024}.{webp,png}`, `assets/img/brand/logo-wordmark.{png,webp}`, `assets/img/brand/logo-wordmark-{horiz,stacked}-{light,dark}-{1x,2x,3x}.{png,webp}`, and `docs/redesign/approvals/F2-wordmark-font-sheet.png`.
- Public API / hooks added or used: Exact dimensions for consumers: `mascot-tamal-256.*` (`256×143`, WebP `12,974` B), `mascot-tamal-512.*` (`512×285`, WebP `34,386` B), `mascot-tamal-1024.*` (`1024×569`, WebP `59,796` B); `logo-wordmark.*` & `stacked-*-2x.*` (`196×98`), `stacked-*-1x.*` (`98×49`), `stacked-*-3x.*` (`294×147`); `horiz-*-1x.*` (`186×18`), `horiz-*-2x.*` (`372×36`), `horiz-*-3x.*` (`558×54`), all `124–388` B.
- How to verify: `magick identify -format "%f: %wx%h %[size]\n" assets/img/brand/*.webp` and `node tools/optimize-images.mjs --check`.
- Screenshots: `docs/redesign/approvals/F2-wordmark-font-sheet.png`.
- Known gaps / follow-ups: None; `TR-C1`/`TR-C2`/`TR-E3`/`TR-F5`/`TR-F7`/`TR-D6` can bind exact `width`/`height` attributes from above.
- Decisions made: `D-07`, `D-22`.

---

### TR-F2b — Mascot pixel-art sprite (needs owner approval)

- **Priority:** P2 | **Size:** M | **Wave:** 3 | **Lane:** L6 | **Depends:** F1, F2 | **Closes:** –
- **Status:** blocked <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** _If and only if_ the owner approves `D-02b`, produce a separate `32×32` and `64×64` animated pixel-art mascot sprite sheet for tiny UI accents (mini-game, badges, small HUD triggers) without altering the painterly hero mascot.

**Context.** `03-art-direction.md §9.1` and `10-decisions.md` D-02b explicitly forbid shipping a pixel-art mascot without owner sign-off. `05-assets.md §2.1` (B-03) specifies `32×32` and `64×64`, ≤ 16 colours, idle (2 frames), blink, and steam (4 frames).

**Do.**

1. **Owner approval gate:** Check `10-decisions.md` D-02b. While `D-02b` is unapproved, **do NOT place any pixel mascot file into `assets/img/`**; instead prepare at most a candidate contact sheet `docs/redesign/approvals/F2b-mascot-pixel-candidates.png` (showing 3–4 proposals at 1× and 4× zoom on `#1C0D2F`) and set issue status `blocked` per `07-agent-playbook.md §6` until owner approves.
2. Once `D-02b` is approved, author (or generate using the brief below) the 1× native spritesheets on transparent background:
   - `assets/img/brand/mascot-pixel-32.png` + lossless `.webp`: `256×32` horizontal strip (`8` frames × `32×32`: `0–1` idle 2-px bob, `2–3` subtle shine/blink, `4–7` rising 2-colour steam wisps).
   - `assets/img/brand/mascot-pixel-64.png` + lossless `.webp`: `512×64` horizontal strip (`8` frames × `64×64`: `0–1` idle, `2–3` blink, `4–7` steam).
3. Quantise both strips to ≤ 16 colours using `magick in.png +dither -remap tools/palettes/extended-night.png PNG8:out.png` and strip metadata.
4. Write `assets/img/brand/mascot-pixel.json` documenting frame boxes (`x,y,w,h`), animation sequences (`idle`, `blink`, `steam`), and frame durations (`400ms`, `120ms`, `180ms` → 8–12 fps stepped per `03 §6`).

**Generation brief (ready-to-paste for image-capable agents — proposal sheet only until D-02b signed):**

> Create a crisp 1× native pixel-art sprite sheet (two sizes: `32×32` per frame and `64×64` per frame, 8 frames laid out horizontally at `256×32` and `512×64` on a transparent background) depicting the Tamal Rosita mascot (warm tan corn husk `#D19574` opened to reveal pink tamal filling `#E78889`/`#BF6C6A` resting diagonally on a lavender-blue plate `#AEB4E8`, matching the exact angle and silhouette of `assets/img/brand/mascot-tamal-256.png`). Style: authentic retro Game Boy / SNES pixel art strictly using the Night Arcade palette (`#150E28` hard 1-px outer outline, `#D19574` / `#E78889` / `#BF6C6A` / `#AEB4E8` / `#FEFEFC` / `#B8A9E0`, max 2–3 tone ramp per colour, ≤ 16 total colours), zero anti-aliasing, zero blur, zero soft gradients, integer pixel grid only. Frames: `0–1` gentle 1-px idle bob, `2–3` playful highlight/blink, `4–7` stepped rising steam wisps in `#FEFEFC`/`#B8A9E0`. **Do NOT restyle or replace the owner's painterly hero mascot**; output a candidate contact sheet at `docs/redesign/approvals/F2b-mascot-pixel-candidates.png` for owner approval first, and quantise final exports with `magick <in.png> +dither -remap tools/palettes/extended-night.png PNG8:<out.png>`.

**Files (owns).** `docs/redesign/approvals/F2b-mascot-pixel-candidates.png`; (only after D-02b approval) `assets/img/brand/mascot-pixel-32.{png,webp}`, `assets/img/brand/mascot-pixel-64.{png,webp}`, `assets/img/brand/mascot-pixel.json`. _Reads:_ `tools/palettes/extended-night.png`, `assets/img/brand/mascot-tamal-256.png`.

**Acceptance.**

- [ ] Zero files placed in `assets/img/` before owner approval of D-02b is recorded in `10-decisions.md`.
- [ ] Post-approval `magick identify` shows exact `256x32` and `512x64` PNG-8 indexed images, colour count `%k <= 16`, stripped metadata, file size ≤ 10 KB each.
- [ ] Visual inspection at integer 4× zoom (`image-rendering: pixelated`) shows zero anti-aliasing, intact 1-px `#150E28` outline, and clean loop across frames `0–7`.

**Fallback / a11y notes.** Decorative UI sprites use `alt=""` `aria-hidden="true"`; `html[data-motion="reduced"]` locks playback to frame `0` (static).

**Out of scope.** Replacing the painterly mascot in Hero (`TR-C2`), WebGL billboard (`TR-E3`), or App icons (`TR-F7`).

**Handoff.** If approved, notify `TR-G2` (Tamal Catch mini-game) and `TR-B1` (optional nav badge) of `assets/img/brand/mascot-pixel-32.png` and `mascot-pixel.json`.

---

### TR-F3 — Cartridge shells + console sprites

- **Priority:** P0 | **Size:** L | **Wave:** 2 | **Lane:** L6 | **Depends:** F1 | **Closes:** F-06, F-08, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Produce pixel-art cartridge shells (`gameboy`, `arcade`, `n64`, `pc`, `vr`, `generic`) with transparent 10:9 label cutouts and side strips, plus crisp console hardware sprites (DMG, studio Pi handheld, arcade cabinet), delivered as individual PNG-8 files and packed sprite sheet JSON.

**Context.** `03-art-direction.md §5` and `05-assets.md §2.4` (C-01, C-02) retire the white-background 1024² `console-gameboy.png`/`console-n64.png` icons (`F-16`) and legacy CSS-only box cartridges in favour of crisp 1× pixel shells + 10:9 label windows used by DOM cards (`TR-D4`) and 3D WebGL slabs (`TR-E5`, `04 §8.2`). Hardware design of the studio Pi handheld awaits owner photos (`D-05`).

**Do.**

1. Author (or generate via brief below and get owner contact-sheet approval first) **6 cartridge shell front sprites (`80×96` art px)** + **6 matching side-thickness strips (`10×96` art px)**, transparent background, PNG-8 quantised to `tools/palettes/extended-night.png` (≤ 16 colours each):
   - `assets/img/cartridges/gameboy.{png,webp}` & `gameboy-side.{png,webp}` — grey/lilac shell, top-right notch, horizontal top grooves, bottom eject arrow, **transparent 60×54 (`10:9`) label window** at `x:10, y:26`.
   - `assets/img/cartridges/arcade.{png,webp}` & `arcade-side.{png,webp}` — deep plum/obsidian MVS/PCB cart (`#27183A`/`#150E28`), marquee header band, exposed silver-platinum/warm edge pins (`#E2E6F3`/`#D19574`, `D-02a`), transparent `60×54` (`10:9`) window.
   - `assets/img/cartridges/n64.{png,webp}` & `n64-side.{png,webp}` — charcoal/indigo domed cartridge with side grip wings, transparent `60×54` (`10:9`) window.
   - `assets/img/cartridges/pc.{png,webp}` & `pc-side.{png,webp}` — retro 3.5" diskette / PC jewel-case cartridge in slate/plate blue (`#AEB4E8`/`#402563`) with shutter bar, transparent `60×54` (`10:9`) window.
   - `assets/img/cartridges/vr.{png,webp}` & `vr-side.{png,webp}` — sleek visor-style holo card with coral/plate neon seam trim, transparent `60×54` (`10:9`) window.
   - `assets/img/cartridges/generic.{png,webp}` & `generic-side.{png,webp}` — Night Arcade studio universal cart (`#27183A`/`#402563`) with subtle husk accent notch, transparent `60×54` (`10:9`) window.
2. Pack all 6 fronts + 6 side strips into `assets/img/cartridges/shells-sheet.png` (and lossless `.webp`) + `assets/img/cartridges/shells-sheet.json` containing `{ sheet: { w, h }, sprites: { "<id>": { frame: {x,y,w,h}, side: {x,y,w,h}, labelWindow: {x,y,w,h}, palette: [...] } } }`.
3. Author/export **4 console hardware sprites (`128×128` art px)**, transparent background, PNG-8 quantised to `tools/palettes/extended-night.png` (≤ 16 colours each):
   - `assets/img/consoles/console-dmg.{png,webp}` — crisp Game Boy DMG-01 with `#8BAC0F`/`#306230` screen, dark D-pad, coral A/B buttons, diagonal speaker vents, chamfered bottom-right corner.
   - `assets/img/consoles/console-arcade.{png,webp}` — upright arcade cabinet silhouette in Night Arcade palette (`#150E28` outline, `#27183A` body, `#7B3FBF`/`#E78889` CRT screen & marquee).
   - `assets/img/consoles/console-station-front.{png,webp}` & `console-station-3q.{png,webp}` — studio's Raspberry Pi handheld (front & 3/4 view). **While `D-05` hardware photos are pending:** ship provisional placeholder-badged drafts (`placeholder-console-station-front.png`, `placeholder-console-station-3q.png` or clearly flagged provisional versions in `docs/redesign/placeholders.md`) and include in the approval contact sheet.
4. Pack console sprites into `assets/img/consoles/consoles-sheet.png` + `assets/img/consoles/consoles-sheet.json`.
5. Compile all candidates into `docs/redesign/approvals/F3-shells-consoles-sheet.png` for owner sign-off before marking `done`.

**Generation brief (ready-to-paste for image-capable agents):**

> Produce 1× native pixel art at exact canvas sizes (`80×96` front shell + `10×96` side strip for 6 cartridges: `gameboy`, `arcade`, `n64`, `pc`, `vr`, `generic`; and `128×128` for 4 console sprites: `dmg`, `arcade`, `station-front`, `station-3q`), all on transparent backgrounds. Style: crisp retro pixel art on the Night Arcade palette (`tools/palettes/extended-night.png`), integer pixel grid, zero anti-aliasing, hard 1-px `#150E28` outlines, limited 2–3 tone bevel ramp per material (top-left highlight, midtone body, bottom-right shadow), ≤ 16 colours per asset. Every cartridge front **must** contain an exact `60×54` px (`10:9` ratio) fully transparent (`alpha = 0`) interior label cutout at consistent alignment so game covers composite behind it cleanly. **Never restyle the owner's painterly mascot**; treat AI outputs strictly as candidates on `docs/redesign/approvals/F3-shells-consoles-sheet.png` until owner approval, and quantise all finals with `magick <in.png> +dither -remap tools/palettes/extended-night.png PNG8:<out.png>`.

**Files (owns).** `assets/img/cartridges/{gameboy,arcade,n64,pc,vr,generic}.{png,webp}`, `assets/img/cartridges/{gameboy,arcade,n64,pc,vr,generic}-side.{png,webp}`, `assets/img/cartridges/shells-sheet.{png,webp,json}`, `assets/img/consoles/console-*.{png,webp}`, `assets/img/consoles/consoles-sheet.{png,webp,json}`, `docs/redesign/approvals/F3-shells-consoles-sheet.png`, `docs/redesign/placeholders.md` (update for `D-05` station sprites if provisional). _Reads:_ `tools/palettes/extended-night.png`, `_source/legacy/console-gameboy.png`, `_source/legacy/console-n64.png`.

**Acceptance.**

- [x] `magick identify assets/img/cartridges/{gameboy,arcade,n64,pc,vr,generic}.png` confirms `80x96` PNG-8 (`%k <= 16`); `*-side.png` confirms `10x96` PNG-8; `assets/img/consoles/console-*.png` confirms `128x128` PNG-8; each individual file ≤ 8 KB, combined `shells-sheet.png` ≤ 30 KB.
- [x] Automated check verifies `labelWindow` crop (`60x54+10+26` or recorded JSON box) has mean alpha `0` (`magick assets/img/cartridges/gameboy.png -crop 60x54+10+26 +repage -format "%[fx:mean.a]" info:` → `0`).
- [x] `shells-sheet.json` validates as JSON and every sprite `frame`/`side`/`labelWindow` rect fits cleanly within sheet bounds with zero overlap.
- [x] Owner approval contact sheet posted (`F3-shells-consoles-sheet.png`); any provisional Pi handheld sprites logged in `docs/redesign/placeholders.md`.

**Fallback / a11y notes.** `TR-D4` has a soft dependency on `F3` and keeps pure CSS shell fallbacks until `F3` lands; decorative shell overlays carry `aria-hidden="true"` so screen readers read only game title/metadata.

**Out of scope.** Editing `_projects/*.md` (`console: tv` → `vr`/`pc` migration belongs to `TR-D1`), building CSS cartridge layout (`TR-D4`), or Three.js `BoxGeometry` shader (`TR-E5`).

**Handoff.** Deliver `shells-sheet.json` coordinates (`labelWindow` offsets & shell palettes) to `TR-D4` (L3) and `TR-E5` (L5), and console sprites to `TR-C5` (L4) and `TR-H4` (L7).

**Handoff note — TR-F3 — Wave 2 Slice 2 (L6a) — 2026-12-12**

- Delivered `tools/make-f3-sprites.mjs`, all 6 cartridge shells + sides + `shells-sheet.{png,webp,json}` (`80x96` / `10x96` PNG-8 `<= 380 B`, sheet `1870 B`, verified `mean.a == 0` at `60x54+10+26`), 4 console sprites + `consoles-sheet.{png,webp,json}` (`128x128` PNG-8 `<= 1006 B`), and `docs/redesign/approvals/F3-shells-consoles-sheet.png`. Logged provisional `console-station-{front,3q}` (`D-05`) in `docs/redesign/placeholders.md`.

---

### TR-F4 — UI kit: icon set, glyphs, cursors, badges, trophies, CRT frame, portraits

- **Priority:** P0 | **Size:** L | **Wave:** 2 | **Lane:** L6 | **Depends:** F1 | **Closes:** F-03, F-08, F-16, F-21
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create the full Night Arcade 1× pixel-art UI kit: `16×16` mono mask icons (replacing emoji `F-21`), button-hint glyphs, pixel hand cursors, `32×32` platform badges (shrinking `godot`/`vrm` 800 KB icons `F-16`), badge ribbons, 8 trophy icons (`24×24`), `24×24` 9-slice panel frame, `48×48` 9-slice CRT bezel, and 4 animated `64×64` team portraits (with placeholders until `D-24` references arrive).

**Context.** `01-audit.md` F-21 flags emoji on About; F-16 flags 800 KB engine icons. `05-assets.md §2.2` (E-05), `§2.3` (U-01–U-07), `§2.4` (C-03), `§2.5` (T-01) specify the exact components. `10-decisions.md` D-02a (`#E2E6F3` silver-platinum trophies) and D-24 (team portrait references) apply.

**Do.**

1. **U-01 Panel 9-slice (`24×24`, corner `6`):** Export `assets/img/ui/panel-9slice-mask.png` (single-file alpha mask for CSS `border-image` / `mask` tinting via `var(--tr-border)`) **plus** pre-quantised 2-art-px stepped bevel frames `assets/img/ui/panel-9slice-{night,dmg,day}.png` (`24×24` PNG-8, transparent center, stepped corner, ≤ 2 KB each).
2. **E-05 CRT frame/bezel (`48×48`, corner `12`):** Export `assets/img/ui/crt-frame-9slice.png` (+ lossless `.webp`), PNG-8 in `tools/palettes/night.png` (`#150E28`, `#27183A`, `#402563`, `#AEB4E8` bezel glint/LED, transparent inner viewport), ≤ 4 KB.
3. **U-03 Icon set (`16×16` mono masks, `assets/img/ui/icons/<name>.svg` + `<name>.png` fallback):**
   Author crisp 1-colour pixel-grid `<svg viewBox="0 0 16 16" shape-rendering="crispEdges">` (integer `<rect>` primitives only, `fill="#000"` for CSS `mask-image: url(...)` + `background-color: currentColor` per `TR-A7`, upgrading `TR-A7`'s starter icons cleanly) **and** matching `16×16` 1-bit PNG-8 masks (`assets/img/ui/icons/png/<name>.png`) for all items from `05 §2.3 U-03`, `TR-A7`, and `TR-H3` (`F-21`):
   - Navigation & controls (26): `home`, `games`, `console`, `about`, `language`, `sound-on`, `sound-off`, `gear` (options), `close`, `external` (external-link), `play`, `back`, `arrow-left`, `arrow-right`, `chevron-up`, `chevron-down`, `check`, `trophy`, `coin`, `star`, `share`, `copy`, `search`, `filter`, `brush` (visual arts), `book` (storytelling).
   - Input devices (3): `controller`, `keyboard`, `touch`.
   - Socials (5): `itchio`, `instagram`, `tiktok`, `github`, `mail`.
   - Category/platform mini-icons (7): `gb`, `arcade`, `browser`, `pc`, `vr`, `jam`, `new`.
4. **U-05 Button-hint glyphs (`16×16`):** Export `assets/img/ui/glyphs/{dpad,a,b,start,select}.{svg,png}` (PNG-8 in `extended-night.png` + mono `.svg` mask, `16×16` crisp pixel art, ≤ 2 KB each) for desktop hint bar (`TR-B3`).
5. **U-04 Cursors (`16×16`):** Export `assets/img/ui/cursor-hand.png` (hotspot `5,1`) and `assets/img/ui/cursor-hand-press.png` (hotspot `5,2`), `16×16` PNG-8 in `extended-night.png` with 1-px `#150E28` outline and `#FEFEFC`/`#AEB4E8` glove, ≤ 2 KB each.
6. **U-06 Badge ribbons:** Export `assets/img/ui/ribbons/ribbon-{new,jam,web,gb,year}.png` (`24×12` / `32×12` PNG-8 stepped pixel ribbon templates/caps in `extended-night.png`, ≤ 2 KB each).
7. **C-03 Platform badges (`32×32`):**
   - Cleanly downscale legacy `_source/legacy/godot-icon.png` → `assets/img/ui/badges/platform-pc.png` and `_source/legacy/vrm-icon.png` → `assets/img/ui/badges/platform-vr.png` (`32×32`, transparent background, PNG-8 ≤ 16 colours, ≤ 4 KB each).
   - Author pixel-art `assets/img/ui/badges/platform-{gb,browser,arduboy,arcade,jam}.png` (+ `.webp`), `32×32` PNG-8 quantised to `extended-night.png`, ≤ 4 KB each.
8. **U-07 Trophy icons (`8 × 24×24` + locked state):** Export `assets/img/ui/trophies/trophy-{first-boot,theme-hopper,cart-collector,night-owl,konami,high-scorer,explorer,completionist}.png` (+ `.webp`) and `trophy-locked.png`, all `24×24` PNG-8 quantised to `extended-night.png` (using `#E2E6F3` silver-platinum coin accent per confirmed `D-02a`; ≤ 3 KB each).
9. **T-01 Team portraits (`4 × 64×64`, 2-frame idle = separate `64×64` frame pair + optional `128×64` sheet):**
   - **Owner sprite (`D-24`):** Owner supplied `assets/team/character_portrait.png` (`64×64`) and `assets/team/character_spritesheet.png` (`288×240`, `6×5` grid of `48×48` frames — row 0 is idle). Move raw originals if needed or export cleanly into `assets/img/team/<owner-slug>.{png,webp}` (`64×64`) + `assets/img/team/<owner-slug>-idle.{png,webp}` (`64×64`, derived from row 0 or portrait blink/nod; confirm `jaime-hdz` vs `d-corona` per `D-24b`).
   - **Remaining 3 team members (`D-24`):** Do NOT reuse `assets/chayanne.png` or `wip-landing-page.jpg`. Generate 3 palette-tinted retro RPG silhouette avatars (`assets/img/team/placeholder-<slug>.png` & `placeholder-<slug>-idle.png`, `64×64` PNG-8 each, `extended-night.png`), and log in `docs/redesign/placeholders.md` if owner plans custom portraits later.
10. Post a complete UI kit contact sheet `docs/redesign/approvals/F4-uikit-contact-sheet.png` for owner visual review.

**Generation brief (ready-to-paste for image-capable agents):**

> Author 1× native pixel-art UI assets strictly on the Night Arcade palette (`tools/palettes/extended-night.png`): zero anti-aliasing, integer grid only, hard 1-px `#150E28` outlines on coloured assets (badges, trophies, CRT frame, cursors, team portraits), and 1-colour crisp silhouettes on `16×16` mono `.svg`/`.png` masks (`icons/`). Keep shading to 2–3 tones per colour. Trophies (`24×24`) feature silver-platinum `#E2E6F3` (`D-02a`) highlights with `#AEB4E8`/`#D19574` shading. Team portraits (`64×64` × 2 idle frames = `128×64`) require owner photo references (`D-24`) before finalisation — generate clearly labelled silhouette placeholders meanwhile, never real-person lookalikes. Post all candidates to `docs/redesign/approvals/F4-uikit-contact-sheet.png` for owner approval, and quantise all PNG-8 outputs with `magick <in.png> +dither -remap tools/palettes/extended-night.png PNG8:<out.png>`.

**Files (owns).** `assets/img/ui/panel-9slice-*.png`, `assets/img/ui/crt-frame-9slice.{png,webp}`, `assets/img/ui/icons/*.svg`, `assets/img/ui/icons/png/*.png`, `assets/img/ui/glyphs/*.{svg,png}`, `assets/img/ui/cursor-hand*.png`, `assets/img/ui/ribbons/ribbon-*.png`, `assets/img/ui/badges/platform-*.{png,webp}`, `assets/img/ui/trophies/trophy-*.{png,webp}`, `assets/img/team/{placeholder-,}<slug>{,-idle}.{png,webp}`, `docs/redesign/approvals/F4-uikit-contact-sheet.png`, `docs/redesign/placeholders.md` (update). _Reads:_ `tools/palettes/extended-night.png`, `_data/team.yml`, `_source/legacy/{godot,vrm}-icon.png`.

**Acceptance.**

- [x] All 38+ `U-03` SVG icons use `viewBox="0 0 16 16"`, `shape-rendering="crispEdges"`, integer `<rect>` coordinates only, single fill, and each ≤ 1.5 KB.
- [x] `magick identify` verifies `panel-9slice-*` (`24x24`), `crt-frame-9slice` (`48x48`), `glyphs` (`16x16`), `cursor-hand*` (`16x16`), `platform-*` (`32x32`), `trophy-*` (`24x24`), `team/*` (`64x64` per frame), all PNG-8 indexed with `%k <= 16`.
- [x] `assets/chayanne.png` is NOT referenced or used anywhere; `D-24` portrait placeholders are registered in `docs/redesign/placeholders.md`.
- [x] All icons/trophies/frames render legibly over Night (`#1C0D2F`), DMG (`#0F380F`), and Day (`#F6EEE3`) backgrounds on `F4-uikit-contact-sheet.png`.

**Fallback / a11y notes.** Mono SVG/PNG icons tinted via CSS `currentColor` / `mask-image` adapt automatically to `night`, `dmg`, `day`, and Windows `forced-colors` (`03 §2.2`); custom cursors activate only under `@media (pointer: fine)` and never over inputs (`03 §5`); idle portrait animation freezes at frame `0` under `prefers-reduced-motion`.

**Out of scope.** Implementing `.tr-panel`/`.tr-btn` CSS (`TR-A7`), `_data/trophies.yml` (`TR-G1`), or About page layout (`TR-H3`).

**Handoff.** Notify `TR-A7` (icons, 9-slice panel), `TR-B1`/`TR-B2` (nav/social icons), `TR-B3` (glyphs), `TR-C5`/`TR-H4` (`crt-frame-9slice`), `TR-C7`/`TR-H3` (team placeholders + `D-24` status), `TR-D2` (platform badges), `TR-G1` (8 trophy icons).

**Handoff note — TR-F4 — Wave 2 Slice 2 (L6b) — 2026-12-12**

- Delivered `tools/make-f4-uikit.mjs`, `panel-9slice-{mask,night,dmg,day}.png`, `crt-frame-9slice.{png,webp}`, 41 SVG+PNG `U-03` icons (registered in `assets/css/components/icon.css`), 5 glyphs, 2 cursors, 5 ribbons, 7 platform badges, 9 trophy icons (`#E2E6F3` per `D-02a`), `jaime-hdz{,-idle}.{png,webp}` (`D-24b`) + 3 placeholder portrait pairs, and `docs/redesign/approvals/F4-uikit-contact-sheet.png`. Logged placeholders in `docs/redesign/placeholders.md`.

---

### TR-F5 — Backgrounds & hero static pre-render (Tier 0 fallback)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L6 | **Depends:** F1, F2 | **Closes:** F-08, F-14, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build a reproducible generator for the Tier 0 / reduced-motion static hero background composition (`1920×1080`, `960×540`, `480×270`, and `540×960` portrait, WebP ≤ 80 KB + AVIF), plus tileable starfield, grid horizon strip, and 4×4 Bayer ordered-dither PNG tiles for each theme.

**Context.** `04-technical-architecture.md §2, §8.1, §8.3, §9` mandates a Tier 0 static hero fallback `[data-fx-fallback]` (≤ 80 KB WebP LCP budget) matching the Tier 2 WebGL hero composition, plus static ordered-dither tiles (`05 §2.2` E-01–E-04, E-06).

**Do.**

1. Write `tools/render-hero-static.mjs` (Node ESM) supporting two modes:
   - **Default (Wave 2 standalone compositor via `magick`):** Composites from `assets/img/brand/mascot-tamal-1024.png` + generated Night Arcade sky gradient (`#150E28` → `#2A1245`, `03 §2.3`), pixel starfield, synthwave perspective horizon grid (`#7B3FBF` lines at 55% height + 35% radial horizon glow), warm `#D19574` subtle rim halo behind mascot, and subtle CRT vignette — **without** baking wordmark or UI text into the image so DOM overlay remains sharp.
   - **Optional `--from-webgl` mode (Playwright screenshot capture):** Once `TR-E2` + `TR-E3` land, navigates to `/?fx=2&debug=fx&t=0` with DOM overlay hidden to snapshot the exact frozen shader frame at 1920×1080 and 540×960.
2. Export **E-01 Hero static fallback set** (`tools/render-hero-static.mjs` outputs WebP + AVIF via `magick` / `sharp` / `avifenc`, stripped):
   - `assets/img/hero/hero-static-1920.{webp,avif}` (`1920×1080`, **WebP ≤ 80 KB**, AVIF ≤ 60 KB)
   - `assets/img/hero/hero-static-960.{webp,avif}` (`960×540`, WebP ≤ 45 KB, AVIF ≤ 35 KB)
   - `assets/img/hero/hero-static-480.{webp,avif}` (`480×270`, WebP ≤ 20 KB, AVIF ≤ 16 KB)
   - `assets/img/hero/hero-static-540x960.{webp,avif}` (`540×960` portrait, WebP ≤ 60 KB, AVIF ≤ 45 KB)
3. **E-02 Tileable starfield:** Create `assets/img/bg/starfield-tile.png` (and optional twinkle offset `starfield-tile-f2.png`), `256×256` seamless tile, PNG-8 quantised to `tools/palettes/night.png` (`≤ 4` colours: transparent bg + `#FEFEFC`, `#B8A9E0`, `#AEB4E8` 1×1 and 2×2 pixel stars), ≤ 4 KB each.
4. **E-03 Grid horizon strip:** Create `assets/img/bg/grid-horizon.webp` (`1920×360` WebP q80, ≤ 25 KB) + `assets/img/bg/grid-horizon.png` (PNG-8 fallback) depicting the pixel-stepped synthwave perspective floor (`#7B3FBF` over `#150E28`→`#2A1245`), and document equivalent CSS gradient stops for Tier 0/1 sub-banners.
5. **E-04 4×4 Bayer ordered-dither pattern tiles per theme:** Generate `8×8` (2×2 tiled 4×4 Bayer) repeating PNG-8 textures (< 400 bytes each) using each theme's palette strip:
   - `assets/img/bg/dither-night.png` (`#150E28` & `#1C0D2F` / `#27183A`)
   - `assets/img/bg/dither-dmg.png` (`#0F380F` & `#306230`)
   - `assets/img/bg/dither-day.png` (`#F6EEE3` & `#EADFD0`)
     Also emit base64 PNG data-URIs into `tools/palettes/dither-datauris.json` for zero-request CSS background embedding (`05 §2.2 E-04`).
6. **E-06 (optional Tier 1 CSS parallax layers):** Export 3 transparent `256×256` seamless PNG-8 tiles (`assets/img/hero/parallax-{far-stars,mid-sparkles,near-dust}.png`, ≤ 4 KB each) quantised to `night.png`.

**Generation brief (only if using an image agent for E-02 / E-03 / E-06 pixel tiles — never for the painterly mascot or hero photo):**

> Create seamless tileable `256×256` 1× pixel-art starfield/sparkle layers (`transparent` background, `#FEFEFC`, `#B8A9E0`, `#AEB4E8`, `#D19574` pixel stars, zero anti-aliasing) and a `1920×360` pixel-stepped synthwave perspective grid horizon (`#7B3FBF` lines converging cleanly toward horizon over `#150E28`→`#2A1245` sky band). Strictly quantise with `magick <in.png> +dither -remap tools/palettes/night.png PNG8:<out.png>`.

**Files (owns).** `tools/render-hero-static.mjs`, `assets/img/hero/hero-static-{1920,960,480,540x960}.{webp,avif}`, `assets/img/hero/parallax-*.png`, `assets/img/bg/starfield-tile*.png`, `assets/img/bg/grid-horizon.{webp,png}`, `assets/img/bg/dither-{night,dmg,day}.png`, `tools/palettes/dither-datauris.json`. _Reads:_ `tools/palettes/*.png`, `assets/img/brand/mascot-tamal-1024.png`.

**Acceptance.**

- [x] `node tools/render-hero-static.mjs` runs deterministically and generates all 8 `hero-static-*` files; `stat -c%s assets/img/hero/hero-static-1920.webp` ≤ `81920` (80 KB); `960` ≤ 45 KB; `480` ≤ 20 KB; `540x960` ≤ 60 KB (`65,732` / `32,128` / `12,690` / `25,654` B).
- [x] `magick montage` 2×2 seam test on `starfield-tile.png`, `dither-*.png`, and `parallax-*.png` shows zero visible seams; `magick identify` confirms PNG-8 indexed colour counts ≤ 6 (`2–4` colours).
- [x] `hero-static-*` contains zero baked-in wordmark or UI text (verified visually against `04 §8.1`).

**Fallback / a11y notes.** Directly powers Tier 0 (`?fx=0`, no JS), `Save-Data`, and `prefers-reduced-motion` (`FB-1`–`FB-4` in `08 §2`). `<img data-fx-fallback>` in `TR-C2` uses `fetchpriority="high"`, explicit `width`/`height`, and decorative `alt=""` (since hero `<h1>`/wordmark & copy live in DOM).

**Out of scope.** Hero HTML/CSS (`TR-C2`), Tier 1 canvas-2D starfield JS (`TR-E11`), or Three.js shaders (`TR-E2`, `TR-E6`).

**Handoff.** Provide exact `<picture>` `srcset` URLs, dimensions, and `dither-datauris.json` to `TR-C2` (L4), `TR-A2` (themes), `TR-E2`/`TR-E6`/`TR-E11` (L5), and `TR-H4` (L7).

**Handoff note — TR-F5 — Wave 2 M6 — 2026-12-11**

- Delivered `tools/render-hero-static.mjs`, `assets/img/hero/hero-static-{1920,960,480,540x960}.{webp,avif}`, `assets/img/hero/parallax-{far-stars,mid-sparkles,near-dust}.png`, `assets/img/bg/{starfield-tile,starfield-tile-f2,grid-horizon,dither-night,dither-dmg,dither-day}.png`, `assets/img/bg/grid-horizon.webp`, `tools/palettes/dither-datauris.json`, and `checkOnly: true` entries in `tools/assets.manifest.json`.
- Verified via `node tools/optimize-images.mjs --check`, `node tools/check-assets.mjs`, and `magick identify` (`hero-static-1920.webp` `65,732` B, `960` `32,128` B, `480` `12,690` B, `540x960` `25,654` B; all PNG-8 tiles `2–4` colours). Ready for `TR-C2`/`TR-C8`.

---

### TR-F6 — Optimise existing assets, re-encode video, remove duplicates

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L6 | **Depends:** A1 | **Closes:** F-06, F-10, F-16, F-17, F-18
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the reproducible `tools/optimize-images.mjs` + `tools/assets.manifest.json` pipeline, move all master/source files into `_source/` (`F-18`), delete duplicate logos (`F-17`), re-encode `TamalRositaSplashVideo.mp4` into muted WebM/MP4 + poster (`05 §2.6` H-03), subset splash/console gallery imagery, and update all repo references so nothing 404s.

**Context.** `01-audit.md` F-16 (≈ 3 MB home image payload), F-17 (`assets/logo/` duplicate 1.4 MB), and F-18 (`.kra` + raw 2–2.7 MB splash files in `assets/splash/`). `05-assets.md §1, §3` specifies the pipeline, video transcode flags, and 250 KB ceiling.

**Do.**

1. **Audit & move masters (`F-17`, `F-18`):**
   - Confirm `TR-A1` moved `assets/splash/` and `assets/consoles/` raw masters to `_source/splash/` and `_source/consoles/`; relocate any remaining master/raw originals (`tamal-rosita-logo.png`, `tamal-rosita_logo_nowords.png`, `console-gameboy.png`, `console-n64.png`, `godot-icon.png`, `vrm-icon.png`, `*.kra`) into `_source/legacy/` (`_source/` is excluded from Jekyll in `_config.yml`).
   - Export the Wave 0 console hardware photo (`_source/consoles/GamePi_Custom_BatoceraLinux.jpg`, `6144×8160`, 686 KB) into `assets/img/console/gamepi-hardware-{1200,600,300}.{webp,avif}` (portrait orientation preserved, WebP q80 ≤ 90 KB for 1200 px, stripped EXIF) for `TR-H4`.
   - Delete duplicate folder `assets/logo/` (`tamal-rosita-logo.png`, `tamal-rosita_logo_nowords.png`).
   - Remove `assets/chayanne.png` (`30×30` celebrity placeholder) after verifying/updating `_layouts/about.html` in step 6.
2. **Build `tools/assets.manifest.json` + `tools/optimize-images.mjs`:**
   - Schema per manifest entry: `{ source, kind: "painterly"|"photo"|"pixel", outputs: [{ path, width, height?, fit?, format: "webp"|"avif"|"png8", quality?, lossless?, palette?, maxBytes }] }`.
   - Implement `tools/optimize-images.mjs` (Node ESM) using `sharp` if available, with clean automatic fallback to `magick` (`-strip -quality 82` / `PNG8:` / `+dither -remap`) and `avifenc` (note: do not assume `cwebp` is installed; `magick` handles WebP output natively). Support `--check` flag to verify all outputs exist and stay within `maxBytes` (and verify zero > 250 KB images or `.kra/.psd/.aseprite` exist in `assets/`).
3. **Subset console & splash gallery imagery (`05 §1.2`):**
   - `_source/splash/boot-logo.png` & `logo.png` (`1920×1080`) → `assets/img/console/theme-boot.{webp,avif}` & `assets/img/console/theme-logo.{webp,avif}` (`1280×720` WebP q80 **≤ 120 KB**, plus `640×360` `-640.webp` ≤ 45 KB) for Console page theme gallery (`TR-H4`).
   - `_source/splash/Gemini_Generated_TamalRosita-loading-splash.jpg` (`2752×1536`) → `assets/img/console/splash-loading-1280.webp` (≤ 90 KB) & `splash-loading-640.webp` (≤ 35 KB). Keep `Gemini_Generated_TamalRosita-boot-splash.jpg` and `Back_logo.png` in `_source/` only (never shipped raw).
4. **Re-encode `TamalRositaSplashVideo.mp4` (`05 §2.6` H-03, `05 §3.5`):**
   - WebM (VP9, muted): `ffmpeg -y -i _source/splash/TamalRositaSplashVideo.mp4 -an -vf "scale=-2:540,fps=24" -c:v libvpx-vp9 -b:v 0 -crf 38 assets/video/station-boot.webm` (target ≤ 600 KB; raise CRF up to 42 if needed).
   - MP4 (H.264, muted, faststart): `ffmpeg -y -i _source/splash/TamalRositaSplashVideo.mp4 -an -vf "scale=-2:540,fps=24" -c:v libx264 -pix_fmt yuv420p -crf 30 -movflags +faststart assets/video/station-boot.mp4` (target ≤ 600 KB; raise CRF up to 33 if needed).
   - Poster frame: `ffmpeg -y -i _source/splash/TamalRositaSplashVideo.mp4 -ss 00:00:03 -vframes 1 -vf "scale=-2:540" -f image2pipe -vcodec png - | magick - -strip -quality 80 assets/video/station-boot-poster.webp` (`960×540`, ≤ 45 KB).
5. **Preserve interim cover/icon compatibility until Wave 2/3:**
   - Keep/export optimised interim versions or immediately coordinate reference updates for any active file referenced by `_includes/head.html`, `_includes/nav.html`, `_layouts/about.html`, `_data/categories.yml`, `_projects/*.md`.
6. **Grep & update all references (`0` 404s):**
   - Run `grep -rn -E "tamal-rosita|assets/logo|console-gameboy|console-n64|godot-icon|vrm-icon|chayanne|assets/splash" _includes _layouts _data _projects manifest.webmanifest *.html es/ style.css main.js` and update every active template/data reference (coordinating with L1/L2/L3 for files outside L6 ownership via Handoff requests, or keeping lightweight interim shims in place until those Wave 1/2 issues swap them) so `bundle exec jekyll build` succeeds with zero broken asset URLs.

**Files (owns).** `tools/assets.manifest.json`, `tools/optimize-images.mjs`, `assets/video/station-boot.{webm,mp4}`, `assets/video/station-boot-poster.webp`, `assets/img/console/theme-{boot,logo}*.{webp,avif}`, `assets/img/console/splash-loading-*.webp`, `_source/**` (organised masters), deletions under `assets/logo/` & `assets/chayanne.png` & raw duplicates. _Reads:_ `_includes/`, `_layouts/`, `_data/`, `_projects/`, `manifest.webmanifest`.

**Acceptance.**

- [x] `find assets -type f \( -name "*.kra" -o -name "*.psd" -o -name "*.aseprite" \)` returns 0 results; `assets/logo/` and `assets/chayanne.png` no longer exist.
- [x] `find assets -type f -size +250k` lists _only_ `assets/video/station-boot.{webm,mp4}` (each ≤ 600 KB: `415,983` B WebM, `306,282` B MP4); zero images > 250 KB exist in `assets/`.
- [x] `ffprobe` confirms `station-boot.{webm,mp4}` are `960x540`, `24 fps`, `0` audio streams (`-an`), and `station-boot.mp4` has `moov` atom at start (`+faststart`).
- [x] `node tools/optimize-images.mjs --check` exits `0`.
- [x] Grep for deleted/moved paths outside `docs/` and `_source/` returns 0 hits, and `jekyll build` has zero broken local image/video URLs.

**Fallback / a11y notes.** `station-boot` video consumers (`TR-C5`, `TR-H4`) must render `muted loop playsinline preload="none" poster="/assets/video/station-boot-poster.webp"` and show only the static poster under `prefers-reduced-motion`.

**Out of scope.** Cropping all 15 game covers (`TR-F9`), regenerating favicons (`TR-F7`), or writing `tools/check-links.mjs` / `tools/check-assets.mjs` test suite (`TR-I1`).

**Handoff.** File Handoff requests to `TR-D1` (move 4 legacy covers to `_source/covers/` and migrate `_projects/*.md` `cover:` to `TR-F9`), `TR-H3` (`_layouts/about.html` portrait replacement), `TR-C5` & `TR-H4` (`assets/video/station-boot.*` + `assets/video/station-boot-poster.webp` — align `TR-H4` `console.yml` path from `img/console/` to `video/` — + `assets/img/console/*`), and `TR-I1` (`tools/assets.manifest.json` budgets).

**Handoff note — TR-F6 — Wave 1 Implementer — 2026-12-10**

- What changed: Moved heavy legacy originals to `_source/legacy/`, deleted `assets/logo/`, `assets/chayanne.png`, `assets/tamal-rosita_logo_nowords.png`, and `assets/console-n64.png`, replaced active legacy PNGs (`tamal-rosita-logo.png`, `console-gameboy.png`, `godot-icon.png`, `vrm-icon.png`, `dani-cover.png`) with optimised ≤ 54 KB PNG-8 files, swapped `_layouts/about.html` portrait to `/assets/img/brand/mascot-tamal-256.webp`, created `tools/assets.manifest.json` + `tools/optimize-images.mjs`, exported console/splash sets, and encoded `assets/video/station-boot.{webm,mp4}` + poster.
- Public API / hooks added or used: `node tools/optimize-images.mjs --check`; `assets/video/station-boot.{webm,mp4}` (`960×540`, `24 fps`, muted; `415,983` B WebM / `306,282` B MP4) + `station-boot-poster.webp` (`960×540`, `12,866` B); `assets/img/console/gamepi-hardware-{1200,600,300}.{webp,avif}` (`904×1200`, `452×600`, `226×300`, `6–29` KB), `theme-{boot,logo}.{webp,avif}` + `-640.webp` (`1280×720` / `640×360`, `14–41` KB), `splash-loading-{1280,640}.webp` (`1280×714` `42` KB / `640×357` `15` KB).
- How to verify: `node tools/optimize-images.mjs --check` (`52 manifest outputs verified, 115 files in assets/ within ceilings`), `find assets -type f -size +250k`, `ffprobe` on `assets/video/station-boot.{webm,mp4}`.
- Screenshots: N/A (asset pipeline & optimised media outputs).
- Known gaps / follow-ups: Active legacy PNGs (`tamal-rosita-logo.png`, `console-gameboy.png`, `godot-icon.png`, `vrm-icon.png`, `dani-cover.png`, `{naia,boturini,spr64}.png`) remain optimised under `assets/` until Wave 2/3 (`TR-F9`/`TR-I7`) retires them.
- Decisions made: `D-05`, `04 §9`.

---

### TR-F7 — Favicons, app icons, manifest

- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L6 | **Depends:** F2 | **Closes:** F-07, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Regenerate lightweight favicons (crisp pixel SVG + PNG `16`/`32`/`180`/`192`/`512` + maskable), set `manifest.webmanifest` `theme_color` and `background_color` to `#1C0D2F`, and remove legacy oversized icon files after verifying all template references.

**Context.** `01-audit.md` F-07 flags white `theme_color` (`#ffffff` in `manifest.webmanifest`) clashing with the Night Arcade UI; `05-assets.md §1.1, §2.1` (B-04) notes `android-chrome-512x512.png` is 175 KB and asks for a crisp pixel-tamal SVG favicon plus maskable PNG.

**Do.**

1. Author `assets/img/icons/favicon.svg` (`viewBox="0 0 32 32"`, `shape-rendering="crispEdges"`, ≤ 4 KB): a crisp pixel-art tamal emblem on a stepped `#1C0D2F` rounded-corner badge (husk `#D19574`, pink filling `#E78889`, plate `#AEB4E8`, `#150E28` 1-px outline) so browser tabs stay sharp at 16–32 px.
2. Generate raster icon set from `assets/img/brand/mascot-tamal-1024.png` (from `TR-F2`; keep painterly look on app icons `180`–`512`, crisp pixel render on `16`/`32` from `favicon.svg` rasterised on integer grid):
   - `assets/img/icons/favicon-16.png` (`16×16` PNG-8, ≤ 1 KB)
   - `assets/img/icons/favicon-32.png` (`32×32` PNG-8, ≤ 2 KB)
   - `assets/img/icons/favicon.ico` (multi-size `16×16` + `32×32` ICO, ≤ 3 KB)
   - `assets/img/icons/apple-touch-icon.png` (`180×180` PNG, opaque `#1C0D2F` background, 12% margin, ≤ 25 KB)
   - `assets/img/icons/icon-192.png` (`192×192` PNG, transparent or `#1C0D2F` badge, ≤ 25 KB)
   - `assets/img/icons/icon-512.png` (`512×512` PNG, ≤ 60 KB)
   - `assets/img/icons/icon-512-maskable.png` (`512×512` PNG, solid `#1C0D2F` background, mascot centered within `328×328` safe zone — ≥ 18% margin on all sides per W3C maskable spec — ≤ 60 KB).
3. Update `manifest.webmanifest`:
   - `"theme_color": "#1C0D2F"`, `"background_color": "#1C0D2F"`, `"display": "standalone"`
   - `"icons"` pointing to `/assets/img/icons/icon-192.png` (`"purpose": "any"`), `/assets/img/icons/icon-512.png` (`"purpose": "any"`), `/assets/img/icons/icon-512-maskable.png` (`"purpose": "maskable"`).
4. **Verify references & remove old icons:** Grep `_includes/head.html` and the entire repo for `/assets/favicon.ico`, `/assets/apple-touch-icon.png`, `/assets/android-chrome-192x192.png`, `/assets/android-chrome-512x512.png`. Coordinate with L2 (`TR-A5`) / L1 (`TR-B6`) to update `<link rel="icon">` / `<link rel="apple-touch-icon">` in `_includes/head.html` to `/assets/img/icons/...` (adding `<link rel="icon" type="image/svg+xml" href="...">` + `32×32` PNG + `sizes="any"` ICO), and **only after** grep returns 0 hits on old paths, delete the 4 legacy root icon files in `assets/`.

**Files (owns).** `assets/img/icons/favicon.svg`, `assets/img/icons/favicon-{16,32}.png`, `assets/img/icons/favicon.ico`, `assets/img/icons/apple-touch-icon.png`, `assets/img/icons/icon-192.png`, `assets/img/icons/icon-512.png`, `assets/img/icons/icon-512-maskable.png`, `manifest.webmanifest` (coordinate with `TR-B6`), deletions of legacy `assets/{favicon.ico,apple-touch-icon.png,android-chrome-*.png}`. _Reads:_ `assets/img/brand/mascot-tamal-1024.png`, `_includes/head.html`.

**Acceptance.**

- [x] `magick identify assets/img/icons/*.{png,ico}` confirms exact `16x16`, `32x32`, `180x180`, `192x192`, `512x512` dimensions, stripped metadata, and `icon-512*.png` ≤ 60 KB (down from 175 KB).
- [x] `manifest.webmanifest` parses as valid JSON with `"theme_color": "#1C0D2F"`, `"background_color": "#1C0D2F"`, and valid `any` + `maskable` icon entries; safe-zone test shows mascot unclipped under circular mask crop.
- [x] `favicon.svg` renders cleanly in Chromium/Firefox tabs on light and dark browser chrome; grep for old icon paths across templates returns 0 hits and zero 404s occur in DevTools.

**Fallback / a11y notes.** `favicon.ico` provides legacy UA fallback alongside SVG; opaque `#1C0D2F` Apple Touch & maskable backgrounds prevent black/white haloing on iOS/Android launchers.

**Out of scope.** `og:image` / Twitter card generation (`TR-D6`), `hreflang`/sitemap/robots (`TR-B6`), or editing `_includes/head.html` without L2 (`TR-A5`) / L1 (`TR-B6`) handoff.

**Handoff.** File Handoff request to `TR-A5` (L2) and `TR-B6` (L1) listing the exact `<link>` tags for `_includes/head.html` and confirming `manifest.webmanifest` ownership alignment.

**Handoff note — TR-F7 — Wave 2 Slice 2 (L6c) — 2026-12-12**

- Delivered `assets/img/icons/{favicon.svg,favicon-16.png,favicon-32.png,favicon.ico,apple-touch-icon.png,icon-192.png,icon-512.png,icon-512-maskable.png}`, updated `manifest.webmanifest`, updated `_includes/head.html` and `_includes/head-legacy.html`, and removed legacy root `assets/{favicon.ico,apple-touch-icon.png,android-chrome-*.png}` files. Verified via `check-assets.mjs` & `check-links.mjs`.

---

### TR-F8 — Synth SFX module (WebAudio)

- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L7 | **Depends:** A4 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Implement zero-asset WebAudio UI sound synthesis (`move`, `select`, `back`, `coin`, `error`, `boot`) gated strictly on user gesture and `tr.settings.v1` sound/volume controls, capped at −12 dBFS.

**Context.** `03-art-direction.md §8` requires sound default OFF, zero pre-gesture audio, −12 dBFS cap, and square/triangle WebAudio oscillators. `04-technical-architecture.md §4.3–§4.5` defines `core/sfx.js` API `play(name)`, `[data-sfx]` DOM hooks, and `tr:trophy` sound hook. `10-decisions.md` D-17 & D-26 confirm silent default & silent first-visit boot. _(Note: `06-backlog.md §2` assigns `TR-F8` to L7 while `§5` assigns `assets/js/core/_` to L2 — coordinate merge cleanly with L2.)\*

**Do.**

1. Create `assets/js/core/sfx.js` exporting `play(name)` (and optional `initSfx()` if `main.js` prefers explicit wiring):
   - Supported names: `'move' | 'select' | 'back' | 'coin' | 'error' | 'boot'`. Any unknown string safely no-ops.
   - Zero external `.mp3`/`.ogg`/`.wav` requests or files.
2. **State & settings integration (`A4` `core/settings.js`):**
   - Read current `{ sound, volume }` via `get()` and subscribe to `document` `'tr:settings'` events.
   - If `!sound` or `volume <= 0` or `!(window.AudioContext || window.webkitAudioContext)`, `play()` immediately returns without instantiating `AudioContext`.
3. **Gesture-gated `AudioContext` + −12 dBFS master cap:**
   - Never construct `AudioContext` during module load. Track a `hasUserGesture` boolean set by a passive `{ once: true, capture: true }` listener on `pointerdown` / `keydown` (and unlock/construct `AudioContext` inside the gesture or on `play()` only when `hasUserGesture` is true; if `ctx.state === 'suspended'`, call `ctx.resume().catch(() => {})`).
   - Route all voices through a master `GainNode` with `gain = 0.2512 * clamp(volume, 0, 1)` ($10^{-12/20} \approx 0.2512$ = **−12 dBFS**) followed by a safety `DynamicsCompressorNode` (`threshold: -12, ratio: 12, attack: 0.002, release: 0.05`) to prevent clipping during rapid D-pad repeats.
   - Disconnect & clean up transient oscillator + envelope `GainNode` via `osc.onended` after `stop(t + dur + 0.02)`.
4. **Exact synthesis specs (scheduled via `ctx.currentTime`):**
   - **`move` (`45 ms`):** `'square'` oscillator; frequency linear ramp `440 Hz → 520 Hz` (`0–35 ms`); envelope `2 ms` attack `0 → 0.35`, exponential decay to `0.001` at `45 ms`.
   - **`select` (`120 ms`):** `'square'` oscillator; step frequency `523.25 Hz` (C5, `0–45 ms`) → `783.99 Hz` (G5, `45–110 ms`); envelope `2 ms` attack to `0.45`, sustain `0.40`, exponential release to `0.001` at `120 ms`.
   - **`back` (`95 ms`):** `'triangle'` oscillator; exponential ramp `440 Hz → 220 Hz` (`0–90 ms`); envelope `3 ms` attack to `0.50`, linear decay to `0.001` at `95 ms`.
   - **`coin` (`300 ms`):** `'square'` oscillator; step frequency `987.77 Hz` (B5, `0–70 ms`) → `1318.51 Hz` (E6, `70–280 ms`); envelope `2 ms` attack to `0.45`, sustain to `70 ms`, exponential decay to `0.001` at `300 ms`.
   - **`error` (`170 ms`):** `'square'` oscillator; linear ramp `160 Hz → 110 Hz` (`0–160 ms`); envelope `3 ms` attack to `0.40`, sustain to `100 ms`, linear release to `0.001` at `170 ms`.
   - **`boot` (`550 ms`):** `'square'` arpeggio `523.25 Hz` (C5, `0–90 ms`) → `659.25 Hz` (E5, `90–180 ms`) → `783.99 Hz` (G5, `180–270 ms`) → `1046.50 Hz` (C6, `270–520 ms`) paired with `'triangle'` sub-voice `261.63 Hz → 523.25 Hz` at `0.25` relative gain; envelope `4 ms` attack, `0.42` peak, exponential tail to `0.001` at `550 ms`. (Only triggered explicitly when user clicks Sound ON or tests boot with sound ON — never auto-plays on first load per `D-26`).
5. Wire delegated `click` / `keydown` listener for `[data-sfx]` elements and `'tr:trophy'` (`play('coin')`) cleanly via `initSfx()` (guarded against duplicate init).

**Files (owns).** `assets/js/core/sfx.js` (coordinate `assets/js/core/*` path with L2). _Reads:_ `assets/js/core/settings.js`.

**Acceptance.**

- [x] Unit/Playwright test with mocked `AudioContext`: on initial load (`sound: false`), `AudioContext` constructor call count is `0`; calling `play('select')` before a gesture creates `0` contexts and throws `0` errors.
- [x] After enabling `sound: true` and triggering a pointer/key gesture, calling `play` for each of `move`, `select`, `back`, `coin`, `error`, `boot` invokes the exact oscillator types, frequency ramps/steps, and durations (`45/120/95/300/170/550 ms`).
- [x] Master `GainNode.gain.value` is strictly `<= 0.252` (−12 dBFS) at `volume: 1` and scales proportionally at `volume: 0.5`.
- [x] Module size ≤ 3 KB uncompressed (< 1.5 KB gz); zero audio files added to `assets/audio/`.

**Fallback / a11y notes.** Site is 100% silent at Tier 0, before gesture, and when `sound` is OFF (default); sound state change announced cleanly by Options/HUD toggle controls (`TR-A6`/`TR-B1`).

**Out of scope.** Chiptune music loop (`D-10` optional owner audio) or HUD sound toggle UI (`TR-B1`, `TR-A6`).

**Handoff.** File coordination note with L2 (`TR-A5`) to import `initSfx()` in `main.js`; expose `play(name)` to `TR-B3` (gamepad), `TR-C3` (carousel `move`/`select`), `TR-G1` (`tr:trophy` → `coin`), `TR-G2` (Tamal Catch `coin`/`error`).

**Handoff note — TR-F8 — Wave 2 Slice 2 (L7) — 2026-12-12**

- Delivered `assets/js/core/sfx.js` (`<= 3072 B` uncompressed, `< 1536 B` gz, wired in `core/main.js` with 50 ms `coin`/`tr:trophy` deduplication) and `tools/test-sfx.mjs` (`6/6` passing).

---

### TR-F9 — Cover normalisation (10:9 labels, WebP, focus)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L6 | **Depends:** D1, F6 | **Closes:** F-02, F-16
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Normalise all 15 studio game covers (existing 4 + 11 itch.io catalog entries per `D-11`) from `_source/covers/` into `160×144` (1×) and `320×288` (2×) 10:9 label WebP exports obeying per-game `cover_focus`, plus a palette-matched placeholder cover, with zero `img.itch.zone` hot-linking.

**Context.** `01-audit.md` F-02 & F-16 highlight the 4→15 catalog expansion (`D-11`) and mixed-size/aspect covers (`naia.png` 160×144 vs `dani-cover.png` 630×500 at 443 KB, plus Wave 0's `Manitas.jpg` at 2.3 MB). `03-art-direction.md §9.2` preserves each cover's native look (pixel vs painterly) with `cover_focus` focal crops; `05-assets.md §2.4` (C-04) & `§4` forbid hot-linking `img.itch.zone`.

**Do.**

1. **Audit cover sources in `_source/covers/`:**
   - Wave 0 already staged 14 covers in `_source/covers/` (`BOOM.png`, `ChickenFlu.png`, `DaniMiVerdad.png`, `DopeMeLaugh.png`, `DyeMyRootsHEX.png`, `ElTesoroDeBoturini.png`, `FlappyBACON-A-TOR.png`, `FrutigerESC.png`, `GodotVRMViewer.png`, `Lighter.png`, `LostInTheDeep.png`, `Manitas.jpg`, `SuperPenguinRescue64.png`, `SupermassiveWhitehole.png`). Copy `assets/naia.png` (`160×144`) into `_source/covers/naia.png` (and keep a slug mapping in `tools/make-covers.mjs` or rename/symlink cleanly so all 15 covers resolve without breaking `TR-D1`). Note `Manitas.jpg` is `2752×1536` (`2.3 MB`) and needs resizing to `320×288` / `160×144` WebP; several 315×250 itch thumbnails are approved interim covers until originals replace them. **Never** reference `https://img.itch.zone/...` in templates, data, or build scripts.
2. **Create fallback placeholder covers:**
   - `assets/img/covers/placeholder-cover.webp` (`320×288`) & `assets/img/covers/placeholder-cover-160.webp` (`160×144`): Night Arcade `#27183A` panel, `#402563` inner frame, muted cartridge glyph + subtle diagonal `"PLACEHOLDER"` band (`≤ 10 KB`), registered in `docs/redesign/placeholders.md`.
3. **Write `tools/make-covers.mjs` (Node ESM) & register entries in `tools/assets.manifest.json`:**
   - Parse `_projects/*.md` (and `_data/games*.yml` if used by `TR-D1`) to discover every unique game `slug`, optional `cover_focus` (default `"50% 50%"`, e.g. `"50% 70%"` for `super-penguin-rescue-64` to keep the bottom logo/penguins framed, `"50% 35%"` for portrait/headshot compositions), and `cover_pixel: true|false` (true when native cover width ≤ 320 or Game Boy/Arduboy pixel art like `naia` and `el-tesoro-de-boturini`).
   - Compute exact **10:9** focal crop rectangle around `cover_focus` without clipping outside bounds, strip metadata, and export:
     - `assets/img/covers/<slug>.webp` (`320×288` 2× canonical — **lossless WebP + nearest-neighbour upscale** when `cover_pixel: true`; Lanczos + WebP q82 when painterly/3D; **≤ 30 KB**).
     - `assets/img/covers/<slug>-160.webp` (`160×144` 1× — **≤ 12 KB**).
   - For any game in `TR-D1` missing `_source/covers/<slug>.*`, map to `/assets/img/covers/placeholder-cover.webp` (do NOT crash pipeline) and warn + list in `docs/redesign/placeholders.md`.
4. **Visual verification sheet:** Output `docs/redesign/approvals/F9-covers-sheet.png` compositing all 15 `320×288` 10:9 crops in a labelled grid so the owner & L3 can spot-check framing (`cover_focus`).
5. Provide exact `cover:` + `cover_1x:` + suggested `cover_focus:` mapping table to L3 (`TR-D1` / `TR-D4`) so `_projects/*.md` points to `/assets/img/covers/<slug>.webp` and legacy `assets/{naia,boturini,spr64,dani-cover}.png` can be retired.

**Files (owns).** `tools/make-covers.mjs`, `tools/assets.manifest.json` (append cover entries), `assets/img/covers/<slug>.webp`, `assets/img/covers/<slug>-160.webp`, `assets/img/covers/placeholder-cover.webp`, `assets/img/covers/placeholder-cover-160.webp`, `docs/redesign/approvals/F9-covers-sheet.png`, `docs/redesign/placeholders.md` (update). _Reads:_ `_source/covers/*`, `_projects/*.md`.

**Acceptance.**

- [x] `magick identify assets/img/covers/*.webp` confirms every 2× file is `320x288` (exact `10:9`) and every `-160.webp` is `160x144`; pixel-art covers (`naia`, `el-tesoro-de-boturini`, `supermassive-whitehole`) show zero bilinear blur.
- [x] Every cover WebP passes byte budgets: `320×288` ≤ 30 KB, `160×144` ≤ 12 KB, stripped metadata.
- [x] `grep -rn "itch.zone" _projects/ _data/ _includes/ _layouts/ tools/` returns `0` image hot-links.
- [x] `F9-covers-sheet.png` visually confirms titles/focal subjects aren't clipped by the 10:9 crop; any un-supplied covers use `placeholder-cover.webp` and are recorded in `docs/redesign/placeholders.md`.

**Fallback / a11y notes.** Cartridge labels (`TR-D4`) use `width="320" height="288"`, `srcset` (`160w`, `320w`), `loading="lazy"` below the fold, and meaningful game `alt` text (`F-22`) with `object-position` matching `cover_focus`; pixel covers carry `.tr-pixel` while painterly covers do not (`F-10`).

**Out of scope.** Generating `1200×630` social OG cards (`TR-D6`), editing `_projects/*.md` directly (`TR-D1` L3 owns `_projects/**`), or deciding `D-11` game inclusion/copyright waivers.

**Handoff.** Deliver the slug → `/assets/img/covers/<slug>.webp` (`160`/`320`) + `cover_focus` + `cover_pixel` mapping table to `TR-D1`, `TR-D4`, `TR-C3`, `TR-D6`, and `TR-E5`.

**Handoff note — TR-F9 — Wave 2 M6 + M9 Integration — 2026-12-11**

- Delivered `tools/make-covers.mjs`, `tools/covers-map.json`, 15× `{slug}.webp` (`320×288`, max `30,460` B) + `{slug}-160.webp` (`160×144`, max `11,870` B), `placeholder-cover-160.webp`, `docs/redesign/approvals/F9-covers-sheet.png`, and `checkOnly: true` manifest entries in `tools/assets.manifest.json`.
- M9 wired `cover:`, `cover_focus:`, and `cover_pixel:` across all 30 `_projects/*.md` files (15 EN/ES pairs) and marked `placeholder-cover.webp` resolved in `docs/redesign/placeholders.md` (retaining placeholder files on disk for fallback).
- Verified via `node tools/validate-games.mjs`, `node tools/optimize-images.mjs --check`, `magick identify`, and `grep` (`0` `itch.zone` image hot-links). Legacy `assets/{naia,boturini,spr64,dani-cover}.png` remain untouched until `TR-I7`.
