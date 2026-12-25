# WS-D — Games catalog

> Lane(s): L3 · Owns: `_projects/**`, `_layouts/{library,game}.html`, `_includes/components/{cartridge,game-card,lightbox}.html`, `assets/css/components/{cartridge,game-card,lightbox}.css`, `assets/css/pages/{library,game}.css`, `assets/js/ui/{library-filter,lightbox}.js`, `assets/img/og/**`, `tools/{validate-games,make-og}.mjs`, `_data/i18n/{en,es}.yml` (`lib.*`, `game.*`) · Reads: `../01-audit.md`, `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../10-decisions.md`
> Workstream goal: Replace the legacy 4-game engine-grouped catalog with the full 15-game bilingual (`ref`-paired) studio catalog (`D-11`), CSS-first multi-shell cartridge cards, progressive-enhancement Library filtering/search/sort, redesigned Game detail pages with an integer-scaled screenshot lightbox, and automated 1200×630 Open Graph cards.
> Shared rules: Never edit `_config.yml` or `_includes/seo.html` directly (request L1 changes via Handoff); keep all user-facing strings in `_data/i18n/{en,es}.yml` (`lib.*`, `game.*`); preserve existing `/projects/<slug>/` and `/es/projects/<slug>/` URLs; every page must work fully at Tier 0 (`?fx=0` / no JS) before adding JS behavior.

## Issues

### TR-D1 — Game data model, `ref` pairing, import 15-game catalog

- **Priority:** P0 | **Size:** L | **Wave:** 1 | **Lane:** L3 | **Depends:** A1, H2 | **Closes:** F-02, F-03, F-05
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Define the canonical game front-matter schema, migrate the 4 existing bilingual games without breaking their URLs, seed bilingual EN/ES entries for the remaining 11 studio games from `../05-assets.md §4` (15 total per `D-11`), and ship `tools/validate-games.mjs` to enforce schema, `ref` pairing, and asset integrity.

**Context.** Currently `_projects/` holds only 4 games grouped by engine (`category: gameboy|godot|vrm`), uses `link` and `console: tv`, has no shared translation key between `<slug>.md` and `es-<slug>.md` (F-05), and misses 11 studio titles from the top 15 on itch.io (`D-11` excludes the bottom 6 external recommendations). See `../01-audit.md §2.1`, `../02-ux-strategy-and-ia.md §5.1–5.2`, `../04-technical-architecture.md §3`, `../05-assets.md §4`, and `../10-decisions.md` D-11.

**Do.**

1. Adopt the following canonical YAML front-matter schema for every file in `_projects/*.md` (replaces legacy `layout: project`, `category:`, and `link:`):

| Field         | Type / Values                                                                         | Req   | Default / Rule     | Notes                                                                                                                                                                                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------- | ----- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`      | `"game"`                                                                              | Yes   | `"game"`           | Uses `_layouts/game.html` (TR-D3).                                                                                                                                                                                                                                                   |
| `ref`         | slug string (kebab-case)                                                              | Yes   | —                  | Shared key linking EN & ES files (e.g. `naia`). Matches canonical filename `<ref>.md` / `es-<ref>.md`.                                                                                                                                                                               |
| `lang`        | `"en"` \| `"es"`                                                                      | Yes   | —                  | Must stay explicit because `_projects/` is a flat collection (`es-*.md`).                                                                                                                                                                                                            |
| `title`       | string                                                                                | Yes   | —                  | Display title of the game.                                                                                                                                                                                                                                                           |
| `tagline`     | string \| `"TBD-owner"`                                                               | Yes\* | —                  | Short subtitle for game hero (`*` `"TBD-owner"` allowed if `itch_only: true`).                                                                                                                                                                                                       |
| `description` | string (≤ 140 chars)                                                                  | Yes   | —                  | First/only sentence hook; reused on cards, game-select panel, meta, and OG cards. **Hard fail > 140 chars.**                                                                                                                                                                         |
| `cover`       | root-relative path string                                                             | Yes   | —                  | Target: `/assets/img/covers/<ref>.webp` (TR-F9). Until TR-F9 lands, existing 4 games keep `/assets/<existing>.png` (or TR-F6 output); `itch_only` stubs use `/assets/img/covers/placeholder-cover.webp` (registered in `../placeholders.md`, never hot-linked from `img.itch.zone`). |
| `cover_focus` | CSS `object-position`                                                                 | No    | `"50% 50%"`        | Crop focus inside 10:9 cartridge label (e.g. `"50% 25%"`).                                                                                                                                                                                                                           |
| `cover_pixel` | boolean                                                                               | No    | `false`            | `true` for native pixel-art covers (adds `.tr-pixel`); `false` for painterly/3D covers (fixes F-10).                                                                                                                                                                                 |
| `screenshots` | array of `{ src, alt, width?, height?, pixel? }`                                      | No    | `[]`               | Empty `[]` on `itch_only` stubs; `pixel: true` triggers integer scaling in TR-D5 lightbox.                                                                                                                                                                                           |
| `platform`    | array of `gameboy` \| `browser` \| `arduboy` \| `pc` \| `mobile` \| `console` \| `vr` | Yes   | —                  | Replaces `category`. Include `browser` whenever playable in browser on itch.io; `console` covers custom Raspberry Pi / Batocera targets (`05 §4`).                                                                                                                                   |
| `engine`      | string \| `"TBD-owner"`                                                               | Yes\* | —                  | e.g. `"GB Studio"`, `"Godot"`, `"Arduboy"`, `"VRM Novel Engine"`.                                                                                                                                                                                                                    |
| `console`     | `gameboy` \| `arcade` \| `n64` \| `pc` \| `vr` \| `generic`                           | Yes   | `"generic"`        | Cartridge shell variant in TR-D4 / TR-F3. Replaces legacy `tv` (`tv` → `vr`).                                                                                                                                                                                                        |
| `type`        | `jam` \| `full` \| `tool`                                                             | Yes   | —                  | Drives Library `Type` filter chip (`02 §5.1` & TR-D2).                                                                                                                                                                                                                               |
| `year`        | integer (YYYY) \| `"TBD-owner"`                                                       | Yes\* | —                  | Used for sorting and Tier 0 year grouping (`"TBD-owner"` only when `itch_only: true`).                                                                                                                                                                                               |
| `jam`         | `{ name, year, theme }` \| `null`                                                     | No    | `null`             | Present on jam games (`type: jam`); `theme` optional or `"TBD-owner"`.                                                                                                                                                                                                               |
| `status`      | `released` \| `jam` \| `prototype` \| `early-access`                                  | Yes   | —                  | Shown in game spec sheet.                                                                                                                                                                                                                                                            |
| `play_url`    | https URL string                                                                      | Yes   | —                  | itch.io game URL (replaces `link`).                                                                                                                                                                                                                                                  |
| `source_url`  | https URL string \| `null`                                                            | No    | `null`             | Public GitHub repository if available.                                                                                                                                                                                                                                               |
| `featured`    | boolean                                                                               | No    | `false`            | `true` includes game in Home Game Select carousel (`S2`, TR-C3).                                                                                                                                                                                                                     |
| `order`       | integer                                                                               | No    | `999`              | Explicit sort priority for featured carousel (1..N).                                                                                                                                                                                                                                 |
| `players`     | string \| `"TBD-owner"`                                                               | Yes\* | `"1"`              | e.g. `"1"`, `"1–2"`.                                                                                                                                                                                                                                                                 |
| `controls`    | string \| `"TBD-owner"`                                                               | Yes\* | —                  | Human-readable input summary.                                                                                                                                                                                                                                                        |
| `languages`   | array of lang codes (`["en"]`, `["es"]`, `["en","es"]`) \| `["TBD-owner"]`            | Yes\* | —                  | Languages supported **inside the game** (distinct from page `lang`).                                                                                                                                                                                                                 |
| `playtime`    | string \| `"TBD-owner"`                                                               | Yes\* | —                  | Estimated session length, e.g. `"10–15 min"`.                                                                                                                                                                                                                                        |
| `accent`      | CSS custom property name                                                              | No    | `"--tr-coral-400"` | One of `--tr-coral-400`, `--tr-husk-400`, `--tr-plate-300`, `--tr-coin-400`, `--tr-ok-400`.                                                                                                                                                                                          |
| `credits`     | array of `{ role, name, url? }`                                                       | No    | `[]`               | Game-specific credits (`license` string optional for third-party asset notices).                                                                                                                                                                                                     |
| `license`     | string \| `null`                                                                      | No    | `null`             | Optional asset/fan-work attribution notice (e.g. SPR64, Dani).                                                                                                                                                                                                                       |
| `itch_only`   | boolean                                                                               | No    | `false`            | `true` = card in Library links directly out to `play_url`; stub page carries `noindex`.                                                                                                                                                                                              |
| `hidden`      | boolean                                                                               | No    | `false`            | `true` = excluded from Library/Home/Sitemap/Prev-Next (e.g. unconfirmed D-11 entries).                                                                                                                                                                                               |
| `og_image`    | root-relative path string \| `null`                                                   | No    | `null`             | Populated by TR-D6 (`/assets/img/og/<ref>-<lang>.png`).                                                                                                                                                                                                                              |
| `permalink`   | path string                                                                           | Yes   | —                  | Must be `/projects/<ref>/` (EN) and `/es/projects/<ref>/` (ES).                                                                                                                                                                                                                      |

2. **ES pairing rules**:
   - Every game has exactly two files: `_projects/<ref>.md` (`lang: en`, `permalink: /projects/<ref>/`) and `_projects/es-<ref>.md` (`lang: es`, `permalink: /es/projects/<ref>/`).
   - Both files share identical `ref`, `platform`, `console`, `type`, `year`, `status`, `play_url`, `source_url`, `featured`, `order`, `itch_only`, `hidden`, and `accent`; text fields (`title`, `tagline`, `description`, `controls`, `playtime`, `jam.theme`, `screenshots[].alt`, `credits[].role`, `license`, Markdown body) are localized per language.
3. **Migrate the 4 existing games** (preserving URLs `/projects/<ref>/` and `/es/projects/<ref>/`):
   - `naia` (`_projects/naia.md`, `_projects/es-naia.md`): `platform: [gameboy, browser]`, `engine: "GB Studio"`, `console: gameboy`, `type: jam`, `year: 2026`, `jam: { name: "MGWJ", year: 2026, theme: "Underwater Cultural Heritage Conservation" }` (ES theme localized), `status: jam`, `featured: true`, `order: 1`, `cover_pixel: true`, `accent: "--tr-plate-300"`. Fix missing Spanish diacritics in `es-naia.md`.
   - `el-tesoro-de-boturini` (`_projects/el-tesoro-de-boturini.md`, `_projects/es-el-tesoro-de-boturini.md`): `platform: [gameboy, browser]`, `engine: "GB Studio"`, `console: gameboy`, `type: jam`, `year: 2025`, `jam: { name: "MGWJ", year: 2025, theme: "Conservation of Documentary Heritage" }`, `status: jam`, `featured: true`, `order: 2`, `cover_pixel: true`, `accent: "--tr-husk-400"`.
   - `super-penguin-rescue-64` (`_projects/super-penguin-rescue-64.md`, `_projects/es-super-penguin-rescue-64.md`): `platform: [console, browser, pc]`, `engine: "Godot"`, `console: n64`, `type: full`, `year: "TBD-owner"` (pending D-11 confirmation), `status: released`, `source_url: "https://github.com/Tamal-Rosita/Super-Penguin-Rescue-64"`, `featured: true`, `order: 3`, `cover_pixel: false`, move third-party Lakitu/Penguin credits into `credits` + `license`.
   - `dani-mi-verdad-e0` (`_projects/dani-mi-verdad-e0.md`, `_projects/es-dani-mi-verdad-e0.md`): `platform: [pc, browser, vr]`, `engine: "Godot / VRM"`, `console: vr` (migrated from `tv`), `type: jam`, `year: 2025` (from repo `GJDDM2025`), `status: prototype`, `source_url: "https://github.com/Tamal-Rosita/GJDDM2025"`, `featured: true`, `order: 4`, `cover_pixel: false`, move Music/Voices/3D Models into `credits`. **Fix existing bug**: `dani-mi-verdad-e0.md` currently has a Spanish `description:` — rewrite `description:` in English (≤ 140 chars).
4. **Create 11 EN+ES stub pairs (22 files)** from `../05-assets.md §4` (entries #1–3, #7–8, #10–15; bottom 6 itch.io listings are external recommendations and must **not** be imported per `D-11`) with `itch_only: true`, `featured: false`, `cover: /assets/img/covers/placeholder-cover.webp` until `TR-F9` generates real covers from `_source/covers/`, and `TBD-owner` on unverified metadata:
   - `frutiger-escape` (#1): `platform: [pc, browser]`, `engine: "Godot"`, `console: pc`, `type: full`, `year: TBD-owner`, `status: released`, `play_url: https://tamalrosita.itch.io/frutiger-escape`.
   - `flappy-bacon-a-tor` (#2): `platform: [browser, mobile]`, `engine: "Unity"`, `console: arcade`, `type: full`, `year: TBD-owner`, `status: released`.
   - `supermassive-whitehole` (#3): `platform: [arduboy]`, `engine: "Arduboy (Arduino, C++)"`, `console: gameboy`, `type: jam`, `year: TBD-owner`, `jam: { name: "1-BIT JAM 14", year: TBD-owner, theme: "TBD-owner" }`, `status: jam`, `cover_pixel: true`.
   - `dope-me-laugh` (#7): `platform: [browser]`, `engine: "Godot"`, `console: generic`, `type: jam`, `year: 2024`, `jam: { name: "GGJ", year: 2024, theme: "Make me laugh" }`, `status: jam`.
   - `dye-my-roots-hex` (#8): `platform: [console, browser]`, `engine: "Godot"`, `console: generic`, `type: jam`, `year: 2023`, `jam: { name: "GGJ", year: 2023, theme: "Roots" }`, `status: jam`.
   - `lost-in-the-deep` (#10): `platform: [pc]`, `engine: "Unity"`, `console: generic`, `type: jam`, `year: 2021`, `jam: { name: "GGJ", year: 2021, theme: "Lost and Found" }`, `status: jam`.
   - `boom-destroy-planets` (#11): `platform: [browser, mobile]`, `engine: "Unity"`, `console: arcade`, `type: full`, `year: TBD-owner`, `status: released`.
   - `lighter` (#12): `platform: [browser, pc]`, `engine: "Unity"`, `console: generic`, `type: jam`, `year: 2019`, `jam: { name: "GGJ", year: 2019, theme: "What home means to you" }`, `status: jam`.
   - `godot-vrm-viewer` (#13): `platform: [pc, browser, vr]`, `engine: "Godot"`, `console: vr`, `type: tool`, `year: TBD-owner`, `status: released`.
   - `manitas` (#14): `platform: [pc, console]`, `engine: "Unity"`, `console: generic`, `type: full`, `year: TBD-owner`, `status: early-access`.
   - `chicken-flu` (#15): `platform: [pc]`, `engine: "Unity"`, `console: generic`, `type: jam`, `year: 2018`, `jam: { name: "GGJ", year: 2018, theme: "Transmission" }`, `status: jam`.
   - Verify exact itch.io slugs on `play_url` before cutover (use `https://tamalrosita.itch.io/<ref>` as initial stub URL and verify against `tamalrosita.itch.io`).
   - Keep `description` ≤ 140 chars in both EN and ES for all 11 stubs (adapt `05 §4` itch verbatim text if > 140 chars or preserve verbatim when ≤ 140 chars).
5. **Create `tools/validate-games.mjs`** (Node ESM, dev-only):
   - Reads all `_projects/*.md`, parses YAML front matter, validates every field against the schema table above (`layout === 'game'`, valid enums, `description.length <= 140`, `"TBD-owner"` allowed only when `itch_only === true`).
   - Verifies every `ref` has exactly one `en` file (`/projects/<ref>/`) and one `es` file (`/es/projects/<ref>/`), with no duplicate `(ref, lang)`.
   - Verifies `cover`, `og_image` (when non-null), and every `screenshots[].src` exist as real files on disk (strip leading `/`).
   - Logs a warning summary of remaining `"TBD-owner"` fields and exits `0` on pass, `1` on any schema/pairing/missing-image error. Add `"check:games": "node tools/validate-games.mjs"` (via Handoff if `package.json` is owned by L1/L8).
6. Request L1 (TR-A1) via Handoff to remove `_data/categories.yml` at cutover (TR-I7) and verify `_config.yml` defaults (`layout: game` for `projects`).

**Files (owns).**

- `_projects/*.md` (modify 8 existing, create 22 new EN/ES stub files)
- `assets/img/covers/placeholder-cover.webp` (create, temporary placeholder until TR-F9)
- `docs/redesign/placeholders.md` (create/append placeholder entry)
- `tools/validate-games.mjs` (create)
- _Reads:_ `../05-assets.md §4`, `../10-decisions.md` (D-11), `_data/categories.yml`

**Acceptance.**

- [x] All 15 studio catalog entries from `05 §4` exist in `_projects/` as 30 bilingual files (`<ref>.md` + `es-<ref>.md`), and the bottom 6 itch.io recommendations are excluded per `D-11`.
- [x] Migrated 4 games keep exact existing URLs (`/projects/{naia,el-tesoro-de-boturini,super-penguin-rescue-64,dani-mi-verdad-e0}/` and `/es/projects/.../`).
- [x] `dani-mi-verdad-e0.md` has an English `description` ≤ 140 chars and `console: vr`.
- [x] Every game `description` is ≤ 140 characters in both EN and ES.
- [x] `node tools/validate-games.mjs` runs cleanly and exits `0` (verified exiting `1` on broken `ref` pair, > 140 char description, or missing image path).
- [x] `BUNDLE_PATH=vendor/bundle bundle exec jekyll build` completes with zero errors and zero missing-layout warnings (using Wave 1 `_layouts/game.html` shim).

**Fallback / a11y notes.** `cover_pixel` ensures painterly covers never get blocky `image-rendering: pixelated` (F-10); `hidden: true` and `itch_only: true` preserve clean no-JS catalog structure without broken internal pages.

**Out of scope.** Downloading or cropping real itch.io cover art (TR-F9), deleting legacy `_layouts/project.html` before TR-D3 lands, or writing long-form prose for the 11 `itch_only` games without owner input.

**Handoff.**

- Exposes canonical front-matter schema to TR-D2, TR-D3, TR-D4, TR-D6, TR-C3 (`featured: true`, `order`), TR-C6 (`jam`), and TR-F9 (`cover`, `cover_focus`).
- Add Handoff request in `WS-A` if `_config.yml` `defaults` or `package.json` script registration is needed.

**Handoff note — TR-D1 — Wave 1 Implementer — 2026-12-10**

- What changed: Migrated the 4 existing bilingual games (`naia`, `el-tesoro-de-boturini`, `super-penguin-rescue-64`, `dani-mi-verdad-e0`) and created 11 bilingual `itch_only: true` stub pairs (30 `_projects/*.md` files total), created `assets/img/covers/placeholder-cover.webp` (`320×288`), created minimal Wave 1 `_layouts/game.html` shim (extending `base.html`), updated `docs/redesign/placeholders.md`, and created `tools/validate-games.mjs`.
- Public API / hooks added or used: Canonical `_projects/*.md` front-matter schema (`layout: game`, `ref`, `lang`, `platform`, `engine`, `console`, `type`, `year`, `jam`, `status`, `play_url`, `featured`, `order`, `itch_only`, `hidden`, `sitemap: false` on stubs); `node tools/validate-games.mjs` / `npm --prefix tools run check:games`.
- How to verify: `node tools/validate-games.mjs` (`30 files, 15 EN/ES ref pairs validated`); `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site`.
- Screenshots: N/A (data catalog & Wave 1 layout shim).
- Known gaps / follow-ups: `_layouts/game.html` is a minimal Wave 1 shim (`TR-D3` replaces it in Wave 2); 11 `itch_only` stubs use `placeholder-cover.webp` until `TR-F9` crops real covers from `_source/covers/`; `super-penguin-rescue-64` and `itch_only` stubs retain `"TBD-owner"` metadata pending owner details (`D-11`). Legacy `/projects/` category grids render empty until Wave 2 `TR-D2` migrates `_layouts/projects.html` off `category:`.
- Decisions made: `D-11`, `04 §12 A-19`.

---

### TR-D2 — Library page: filters, search, sort

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** D1, D4 | **Closes:** F-02, F-03, F-15
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build the redesigned `/projects/` and `/es/projects/` Library pages with progressive-enhancement filtering (platform, type, language, playable-in-browser), client-side search, sorting, and URL state sync.

**Context.** The legacy `_layouts/projects.html` and `_includes/projects_grid.html` group only 4 games by engine with inline styles and zero search/filtering (`../01-audit.md` F-02, F-03, F-15). See `../02-ux-strategy-and-ia.md §5.1` and `../04-technical-architecture.md §2, §4.5–4.6`.

**Do.**

1. Create `_layouts/library.html` (extending `base.html`, replacing `_layouts/projects.html`) and update `projects.html` (`ref: projects`, `lang: en`, `layout: library`) and `es/projects.html` (`ref: projects`, `lang: es`, `layout: library`).
2. Add `_data/i18n/{en,es}.yml` strings under `lib.*` (page title/meta, filter group headings, chip labels for platforms/types/languages/playable, search label & placeholder, sort options, result count pattern `{count}/{total}`, empty state `"No cartridges match. Blow on the contacts?"` / ES adaptation, reset button, archive/undated heading, `"All Games on itch.io"` CTA).
3. Render the **Tier 0 / no-JS baseline** directly in Liquid inside `_layouts/library.html`:
   - Filter `site.projects` by `lang == page.lang` and `hidden != true`.
   - Group games by `year` descending (`2026`, `2025`, …) with a trailing `"Undated / Archive"` group for any `year == "TBD-owner"` items; sort items within each year by `order` ascending then `title`.
   - Render each year group as `<section class="tr-lib-year" data-year-group="{{ grp_year }}">` with an `<h2>` year heading and `<ul class="tr-lib-grid">` of `<li>{% include components/game-card.html game=game variant="grid" %}</li>`.
4. Render the **interactive toolbar** wrapped in `<div class="tr-lib-controls js-only" data-library-controls>` (hidden cleanly when `html.js` is absent):
   - **Platform chips** (`role="group"`, `aria-label` from `lib.filter_platform`): All, Game Boy (`gameboy`), Browser (`browser`), Arduboy (`arduboy`), Console/Pi (`console`), Mobile (`mobile`), PC/Godot (`pc`), VR/VRM (`vr`).
   - **Type chips** (`role="group"`): All, Jam (`jam`), Full game (`full`), Tool (`tool`).
   - **In-game language chips** (`role="group"`): All, EN (`en`), ES (`es`).
   - **Playable in browser** toggle button (`aria-pressed="false"`, `data-filter-playable`).
   - **Search input**: `<label for="tr-lib-search">` + `<input id="tr-lib-search" type="search" data-lib-search>` matching substrings (case/diacritic-normalized) against `data-search` (`title + description + tagline + engine + jam`).
   - **Sort select**: `<label for="tr-lib-sort">` + `<select id="tr-lib-sort" data-lib-sort>` with `newest` (default) and `az`.
   - **Live result counter**: `<p class="tr-lib-count" aria-live="polite" data-lib-count></p>` announcing e.g. `"Showing 15 of 15 cartridges"`.
   - **Empty state** (`hidden` by default, `[data-lib-empty]`): displays `lib.empty_title` + `"Blow on the contacts?"` copy + `<button type="button" data-lib-reset>` that resets all filters, search, and URL params.
5. Implement `assets/js/ui/library-filter.js` (vanilla ES module, initialized when `[data-library]` is present, zero globals):
   - Reads `[data-game-card]` attributes (`data-platforms`, `data-type`, `data-langs`, `data-playable`, `data-year`, `data-search`, `data-slug`) into memory on init.
   - Reads initial state from URL query params (`?platform=...&type=...&lang=...&playable=1&q=...&sort=az`) AND maps legacy URL hashes (`#gameboy` → `platform=gameboy`, `#godot` → `platform=pc`, `#vrm` → `platform=vr`) to initial filter state.
   - Syncs state back to URL with `history.replaceState(null, "", nextUrl)` (preserving any unrelated debug params like `?fx=`/`?theme=` or rewriting clean search params).
   - When `sort === "newest"`, shows year `<section>` headings that have ≥ 1 matching card and hides empty sections; when `sort === "az"`, shows a single flat `<ul class="tr-lib-grid" data-lib-flat>` sorted by `title.localeCompare(lang)` (moving nodes back to year groups on `newest`).
   - Emits `play('move')` / `play('select')` via `core/sfx.js` on chip click (no-op when sound is off).
6. Style in `assets/css/pages/library.css` (inside `@layer pages`, zero inline styles, responsive grid `repeat(auto-fill, minmax(min(100%, 15rem), 1fr))`, 44×44 px minimum chip touch targets, `--tr-plate-300` focus rings) and append CSS/JS entries to `_data/assets.yml`.

**Files (owns).**

- `_layouts/library.html` (create)
- `projects.html`, `es/projects.html` (modify front matter to `layout: library`, `ref: projects`)
- `assets/css/pages/library.css` (create)
- `assets/js/ui/library-filter.js` (create)
- `_data/assets.yml` (append library CSS/JS)
- `_data/i18n/{en,es}.yml` (append `lib.*` namespace)
- _Reads:_ `_projects/**`, `_includes/components/game-card.html`, `assets/js/core/sfx.js`

**Acceptance.**

- [x] `/projects/` and `/es/projects/` render all non-`hidden` games (`hidden: true` excluded) in both Tier 0 (no JS, grouped by year descending) and Tier 1+ (filterable/searchable/sortable).
- [x] All 4 filter dimensions (platform, type, in-game language, playable-in-browser), substring search, and both sort modes (`newest`, `az`) work interactively and update the `aria-live="polite"` result count.
- [x] Filtering/sorting/search syncs to URL query parameters and restores cleanly on page reload; legacy hashes (`#gameboy`, `#godot`, `#vrm`) pre-apply matching platform filter.
- [x] Zero results reveal the empty state (`"No cartridges match. Blow on the contacts?"` / ES equivalent) and a working Reset button.
- [x] Zero inline styles remain (replaces `_includes/projects_grid.html`); tap targets ≥ 44 px on touch; passes keyboard-only navigation and all 3 themes (`night`, `dmg`, `day`).

**Fallback / a11y notes.** With JS disabled (`?fx=0` / no `html.js`), `.js-only` filter controls stay hidden and visitors see the complete catalog grouped cleanly by year with working links. Filter chips use `<button aria-pressed="true|false">` inside labelled `role="group"` containers; search & sort use explicit `<label>` elements; empty-state reset returns focus to the search input or first chip.

**Out of scope.** Changing global HUD nav (TR-B1), building the 3D carousel (TR-E5), or deleting legacy `_layouts/projects.html` / `_includes/projects_grid.html` before cutover (TR-I7 — keep untouched or mark deprecated until TR-I7).

**Handoff.**

- Coordinate with `TR-A5` / `main.js` (L2) if conditional module loading hooks on `[data-library]` rather than a page script tag.
- Attach desktop (1280×800) and mobile (360×740) screenshots of `/projects/` (all themes) and empty state under `docs/redesign/screenshots/TR-D2/`.

**Handoff note — TR-D2 — Wave 2 Slice 2 (L3) — 2026-12-12**

- Delivered `_layouts/library.html`, updated `projects.html` & `es/projects.html` (`layout: library`, `page_css: library`), `assets/css/pages/library.css`, `assets/js/ui/library-filter.js` (wired in `core/main.js`), and `lib.*` EN/ES keys. Preserved `#gameboy`, `#godot`, `#vrm` anchor IDs for legacy fragment links (`check-links.mjs` PASS). Verified live in Chromium across `night`/`dmg`/`day` and `360px`/`1280px`.

---

### TR-D3 — Game page template

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** D1, D4, A7 | **Closes:** F-08, F-10
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build `_layouts/game.html` and `assets/css/pages/game.css` implementing all 7 sections specified in `../02-ux-strategy-and-ia.md §5.2`, replacing the legacy room-themed `_layouts/project.html`.

**Context.** The legacy `_layouts/project.html` wraps every game in `.room`/`.wall`/`.floor`, lacks a spec sheet, structured credits, related games, prev/next navigation, and sharing, and renders body copy in Press Start 2P (`../01-audit.md` F-08, F-09). See `../02-ux-strategy-and-ia.md §5.2` and `../03-art-direction.md §3–4`.

**Do.**

1. Create `_layouts/game.html` (extending `base.html`) implementing these exact 7 sections in order:
   1. **Hero**:
      - Back breadcrumb to Library (`/projects/` or `/es/projects/`).
      - Large cartridge preview via `{% include components/cartridge.html game=page size="lg" decorative=true %}`.
      - `<h1>{{ page.title }}</h1>`, optional `<p class="tr-game-tagline">{{ page.tagline }}</p>` (suppress if `"TBD-owner"`), `<p class="tr-game-hook">{{ page.description }}</p>`, and `.tr-badge` pills (platform, jam, status).
      - Primary CTA `<a class="tr-btn tr-btn--primary tr-game-play" href="{{ page.play_url }}" target="_blank" rel="noopener noreferrer" data-sfx="select" data-outbound="itch">▶ {{ i18n.game.play_cta }}</a>` (sticky bottom bar on narrow viewports via CSS `position: sticky`, no JS), plus optional secondary `Source ↗` button if `page.source_url` is set.
      - If `page.itch_only == true`, include a clear banner note linking to itch.io (and expose `page.itch_only` so `TR-B6`'s SEO partial adds `<meta name="robots" content="noindex">`).
   2. **Spec sheet panel** (`.tr-panel` with window-title tab `i18n.game.specs_heading`):
      - `<dl class="tr-spec-sheet">` displaying the 9 required rows: `Platform`, `Engine`, `Year`, `Jam` (format `name (year) — theme`, omit if `null`), `Players`, `Controls`, `Languages` (uppercase codes joined cleanly), `Play time`, `Status` (localized via `i18n.game.statuses[page.status]`). Display `"—"` for any `"TBD-owner"` or empty value so raw sentinel text never leaks to visitors.
   3. **Description**:
      - `<article class="tr-prose">` wrapping `{{ content }}` in `--tr-font-body` (`Atkinson Hyperlegible`), `font-size: clamp(1rem, 1.2vw, 1.125rem)`, `line-height: 1.6`, `max-width: 65ch`.
   4. **Screenshots** (rendered only when `page.screenshots.size > 0`):
      - Responsive gallery grid (`<ul class="tr-shots-grid">`) of `<a href="{{ shot.src | relative_url }}" class="tr-shot-link" data-lightbox-trigger data-index="{{ forloop.index0 }}" data-src="{{ shot.src | relative_url }}" data-alt="{{ shot.alt | escape }}" data-pixel="{{ shot.pixel | default: false }}"><img class="{% if shot.pixel %}tr-pixel{% endif %}" src="{{ shot.src | relative_url }}" alt="{{ shot.alt | escape }}" {% if shot.width %}width="{{ shot.width }}" height="{{ shot.height }}"{% endif %} loading="lazy"></a>`.
      - Include the lightbox `<dialog>` partial (`{% include components/lightbox.html %}`) at the bottom of `_layouts/game.html` (TR-D5).
   5. **Credits + license note** (rendered when `page.credits.size > 0` or `page.license`):
      - `.tr-panel` listing each credit (`role`: `name` with optional external link) and a styled note paragraph for `page.license`.
   6. **Prev / Next cartridge & Related games**:
      - Build deterministic ordered pool in Liquid: `site.projects | where: "lang", page.lang | where_exp: "g", "g.hidden != true and g.itch_only != true"` sorted by `order` / `title` (or `year` descending). Find `page.ref` index to render `<nav class="tr-game-pager" aria-label="{{ i18n.game.pager_label }}">` with Previous cartridge and Next cartridge links.
      - Compute up to **3 related games** from same-`lang`, non-`hidden` pool excluding `page.ref`, prioritizing shared `platform` or `jam.name` overlap; render in `<ul class="tr-related-grid">` using `{% include components/game-card.html game=rel variant="compact" %}`.
   7. **Share bar**:
      - `.js-only` button (`data-share-url="{{ page.url | absolute_url }}"`, `data-share-title="{{ page.title | escape }}"`) calling `navigator.share` when available on mobile/supported browsers and falling back to `navigator.clipboard.writeText(...)` + showing a status toast (`i18n.toast.link_copied`) via `toast.js` (TR-A7). Small inline module or helper in `assets/js/ui/share.js` (or bundled with game page enhancements).
      - Tier 0 fallback: displays canonical URL text/link inside a `<details>` or subtle inline input/code snippet so visitors without JS can still copy the URL.
2. Add `game.*` strings to `_data/i18n/{en,es}.yml` (all 9 spec labels, status names, section headings, `"Play on itch.io"`, `"View source"`, `"Previous cartridge"`, `"Next cartridge"`, `"Related cartridges"`, `"Share"` / `"Copy link"`, `"Copied!"`).
3. Create `assets/css/pages/game.css` inside `@layer pages` and append to `_data/assets.yml`.

**Files (owns).**

- `_layouts/game.html` (create)
- `assets/css/pages/game.css` (create)
- `assets/js/ui/share.js` (create, tiny `< 1 KB` ES module for share/copy button, or trigger via `[data-share-btn]`)
- `_data/assets.yml` (append game CSS/JS)
- `_data/i18n/{en,es}.yml` (append `game.*` namespace)
- _Reads:_ `_projects/*.md`, `_includes/components/{cartridge,game-card,lightbox}.html`, `_includes/components/{badge,panel,section-head,toast}.html`

**Acceptance.**

- [x] All 4 full game pages render cleanly in EN and ES at `/projects/<ref>/` and `/es/projects/<ref>/` with all 7 sections present and populated.
- [x] `itch_only: true` pages (if visited directly) never output `"TBD-owner"` strings and display a clean fallback to itch.io.
- [x] Body description renders in Atkinson Hyperlegible at `≥ 16px` and `max-width: 65ch`; `<h1>` uses Jersey 15.
- [x] Spec sheet uses semantic `<dl>`/`<dt>`/`<dd>` with all 9 fields; Prev/Next and 3 Related game cards navigate correctly.
- [x] Clicking screenshots opens the raw image in Tier 0 (no JS) and opens the `<dialog>` lightbox once TR-D5 lands.
- [x] Share button copies URL and triggers accessible toast (`role="status"`).
- [x] Passes all 3 themes (`night`, `dmg`, `day`), Tier 0 (`?fx=0`), keyboard focus order, and 360px–1920px viewports with zero horizontal overflow.

**Fallback / a11y notes.** Sticky Play CTA must never obscure focused elements (`scroll-padding-bottom` on narrow screens). All `<img>` carry meaningful `alt` or `alt=""` when decorative; external itch/GitHub links include screen-reader `"opens in new tab"` cue (`common.external_hint`).

**Out of scope.** Writing the `<dialog>` lightbox script/CSS (TR-D5), generating OG images (TR-D6), or firing GA4 `itch_click` tracking (TR-G6 — just add `data-outbound="itch"` hook).

**Handoff.**

- Provides `[data-lightbox-trigger]` contract and `{% include components/lightbox.html %}` slot for TR-D5.
- Request `TR-B6` (`_includes/seo.html`) to honor `page.itch_only` (`<meta name="robots" content="noindex">`) and `page.og_image`.
- Attach screenshots of `/projects/naia/` and `/es/projects/dani-mi-verdad-e0/` under `docs/redesign/screenshots/TR-D3/`.

**Handoff note — TR-D3 — Wave 2 Slice 2 (L3) — 2026-12-12**

- Delivered `_layouts/game.html` (all 7 sections + `TR-D5` `lightbox.html` include), `assets/css/pages/game.css` (loaded via `layout.page_css` support in `_includes/assets-css.html`), and `assets/js/ui/share.js` (1016 B, wired in `core/main.js`). Verified `/projects/naia/` & `/es/projects/dani-mi-verdad-e0/` in Jekyll + headless Chromium (`0` console/HTTP errors, `0` overflow).

---

### TR-D4 — Cartridge & game-card components (all shells)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** D1, A7 (soft F3) | **Closes:** F-10, F-15, F-22, F-24
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create reusable `cartridge.html` and `game-card.html` components with CSS-first shells for `gameboy`, `arcade`, `n64`, `pc`, `vr`, and `generic`, 10:9 cover labels, badges, pixel-grid motion, accessible card links, and all `04 §4.5` data hooks.

**Context.** Legacy `projects_grid.html` and `style.css` wrap entire block cards inside `<a>`, put `aria-label` on a `<div>`, repeat `<title> Cover Art`, force `image-rendering: pixelated` on non-pixel covers, and only style 3 shells (`gameboy`, `n64`, `tv`). See `../01-audit.md` F-10, F-15, F-22, F-24, `../03-art-direction.md §4–5`, and `../04-technical-architecture.md §4.5–4.6`.

**Do.**

1. **Cartridge component (`_includes/components/cartridge.html` + `assets/css/components/cartridge.css`)**:
   - Signature: `{% include components/cartridge.html game=game size="md" decorative=false %}` (`size`: `sm | md | lg`, default `md`; `decorative`: bool, default `false`).
   - Markup:
     - `<div class="tr-cart tr-cart--{{ game.console | default: 'generic' }} tr-cart--{{ size | default: 'md' }}" {% if decorative %}aria-hidden="true"{% endif %}>`
     - Shell chrome (`.tr-cart__shell` with top grip/notch/marquee/visor accents purely in CSS using `--tr-px` stepped borders and theme/shell tokens — NO `border-radius` smooth curves; stepped pixel corners only per `03 §4`).
     - Support all 6 shells:
       - `gameboy`: grey plastic shell (`#9A9BA8` / theme-aware surface tint), top corner notch, ribbed grip bars, `▼` insert arrow.
       - `arcade`: dark charcoal PCB/cart (`#2B2640`) with top marquee strip and edge connector teeth.
       - `n64`: wide slate-grey cart (`#454354`) with raised top crest and arched label recess.
       - `pc`: 3.5" floppy / jewel-case hybrid with metal shutter tab and write-protect corner notch.
       - `vr`: sleek visor/holo cartridge frame with angled front bezel and status bar.
       - `generic`: clean stepped Night Arcade cart frame in `--tr-surface` / `--tr-border`.
     - **TR-F3 sprite upgrade slot**: include `<span class="tr-cart__sprite" aria-hidden="true"></span>` (or CSS `--cart-sprite` background layer on `.tr-cart--{{ shell }}`) that stays transparent/hidden until `TR-F3` provides `assets/img/cartridges/<shell>.png` (`C-01`, 80×96 art px with transparent 10:9 window), letting sprites swap in with zero Liquid edits.
     - **10:9 label window** (`.tr-cart__label`): `aspect-ratio: 10 / 9; overflow: hidden;` containing `<img class="tr-cart__img{% if game.cover_pixel %} tr-pixel{% endif %}" src="{{ game.cover | relative_url }}" alt="{% unless decorative %}{{ game.title | escape }}{% endunless %}" width="320" height="288" loading="lazy">`. To keep inline `style=` strictly restricted to `--accent` on `[data-game-card]` (`04 §4.6`), apply `cover_focus` either via `--tr-cover-focus` on `[data-game-card]` inherited by `.tr-cart__img { object-position: var(--tr-cover-focus, 50% 50%); }` or via semantic modifier classes (`.tr-cart__img--focus-top|bottom|left|right|center`).
2. **Game-card component (`_includes/components/game-card.html` + `assets/css/components/game-card.css`)**:
   - Signature: `{% include components/game-card.html game=game variant="grid" show_play=true %}` (`variant`: `grid | carousel | compact`, default `grid`).
   - Root element `<article>` MUST include all `04 §4.5` attributes + D2 filter attributes + `04 §4.6` `--accent` property:
     ```html
     <article
       class="tr-game-card tr-game-card--{{ variant | default: 'grid' }}"
       data-game-card
       data-slug="{{ game.ref }}"
       data-cover="{{ game.cover | relative_url }}"
       data-console="{{ game.console | default: 'generic' }}"
       data-accent="{{ game.accent | default: '--tr-coral-400' }}"
       data-platforms="{{ game.platform | join: ',' }}"
       data-type="{{ game.type }}"
       data-langs="{{ game.languages | join: ',' }}"
       data-playable="{% if game.platform contains 'browser' %}true{% else %}false{% endif %}"
       data-year="{{ game.year }}"
       data-itch-only="{{ game.itch_only | default: false }}"
       data-search="{{ game.title | append: ' ' | append: game.description | append: ' ' | append: game.engine | append: ' ' | append: game.jam.name | downcase | escape }}"
       style="--accent: var({{ game.accent | default: '--tr-coral-400' }});"
     ></article>
     ```
   - Card interior uses the **accessible stretched-link pattern** (fixes F-24):
     - Cartridge visual with `decorative=true` (`aria-hidden="true"`, `alt=""` — fixes F-22!).
     - `<h3 class="tr-game-card__title">`: single primary `<a class="tr-game-card__link" href="...">` whose `::after` pseudo-element covers the entire `<article>` (`href` points to `game.play_url` with `target="_blank" rel="noopener noreferrer"` when `game.itch_only == true`, or `game.url | relative_url` otherwise).
     - Hook `<p class="tr-game-card__desc">{{ game.description }}</p>` (clamped cleanly at 2–3 lines without cutting mid-word, body font).
     - Badges row (`.tr-badge` from TR-A7): year ribbon (omitted if `"TBD-owner"`), jam badge (`{{ game.jam.name }} {{ game.jam.year }}`, omitted if `null`), primary platform badge (`GB | WEB | ARD | PC | VR`), and `itch.io ↗` badge when `game.itch_only == true`.
     - Secondary `"Play ↗"` link (`<a class="tr-btn tr-btn--secondary tr-game-card__play" href="{{ game.play_url }}" ...>` with `position: relative; z-index: 2` so it sits above the stretched link; shown on hover/focus-within on pointer-fine desktop and always visible on touch; omitted when `game.itch_only == true` or `show_play == false`).
3. **Motion & interaction**:
   - Idle bob (`03 §5`): `.tr-cart` inside carousel or featured context animates `translateY(0)` ↔ `translateY(calc(var(--tr-px) * -1))` via `@keyframes tr-cart-bob` with `animation-timing-function: steps(2, end)` over `1.2s`. Disabled automatically under `html[data-motion="reduced"]`, `@media (prefers-reduced-motion: reduce)`, and `html[data-fx="0"]` (Tier 0).
   - Hover / `:focus-within` on `.tr-game-card`: lifts cartridge `2` art px (`translateY(calc(var(--tr-px) * -2))`), illuminates border/drop-glow with `--tr-husk-400` (or `var(--accent)`), and renders a crisp `calc(var(--tr-px) * 0.5)` (min `2px`) `--tr-focus` (`--tr-plate-300`) outline + offset when focused via `:focus-visible`.
4. Append `cartridge.css` and `game-card.css` to `_data/assets.yml` inside `@layer components`.

**Files (owns).**

- `_includes/components/cartridge.html` (create)
- `_includes/components/game-card.html` (create)
- `assets/css/components/cartridge.css` (create)
- `assets/css/components/game-card.css` (create)
- `_data/assets.yml` (append component CSS entries)
- _Reads:_ `../03-art-direction.md §4–5`, `../04-technical-architecture.md §4.5–4.6`, `_includes/components/badge.html` (TR-A7), `assets/img/cartridges/*` (once TR-F3 lands)

**Acceptance.**

- [x] All 6 cartridge shells (`gameboy`, `arcade`, `n64`, `pc`, `vr`, `generic`) render distinctly in CSS across `night`, `dmg`, and `day` themes and `forced-colors: active`.
- [x] Cover labels enforce exact `10:9` aspect ratio (`aspect-ratio: 10 / 9`), respect `cover_focus`, and apply `.tr-pixel` ONLY when `cover_pixel: true`.
- [x] Every `[data-game-card]` emits `data-slug`, `data-cover`, `data-console`, and `data-accent` (plus filter attributes) and carries zero non-`--accent` inline styles. _(Uses `--accent` + `--tr-cover-focus` CSS custom properties only.)_
- [x] Screen reader navigates card cleanly: single link announcement (title), no repeated image alt text, secondary Play button reachable via Tab, visible focus ring everywhere.
- [x] Idle bob pauses under `?motion=reduced`, `prefers-reduced-motion: reduce`, and `?fx=0`. _(Verified live in headless Chromium on `/projects/`: `getComputedStyle(cart).animationName === 'none'` under both `?fx=0` and `?motion=reduced`.)_

**Fallback / a11y notes.** Works at Tier 0 with pure CSS shells and native `<a>` links; works inside `<ul>`/`<li>` lists for carousel (TR-C3) and Library (TR-D2); touch targets on card and Play CTA ≥ 44×44 px.

**Out of scope.** Producing PNG-8 shell sprites (`TR-F3`), building the 3D carousel (`TR-E5`), or writing carousel JS (`TR-C3`).

**Handoff.**

- Consumed directly by `TR-D2` (Library), `TR-D3` (Game page), `TR-C3` (Game Select carousel), `TR-C6` (Save Files), and `TR-E5` (reads `data-slug`, `data-cover`, `data-console`, `data-accent` from `[data-game-card]`).
- When `TR-F3` (`C-01`) lands, add sprite URL rules in `cartridge.css` without changing HTML include signatures.
- Attach contact-sheet screenshot of all 6 shells × 3 themes under `docs/redesign/screenshots/TR-D4/`.

**Handoff note — TR-D4 — Wave 2 M3 + M9 Integration — 2026-12-11**

- Delivered `_includes/components/{cartridge,game-card}.html`, `assets/css/components/{cartridge,game-card}.css` (registered in `_data/assets.yml`), and `game.play_short` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Marked `review` because Wave 2 consumers (`TR-D2` Library, `TR-D3` full Game page, `TR-C3` Carousel) are not yet built to render the component into live pages or generate the `TR-D4` contact sheet.

**Handoff note — TR-D4 (Promoted to `done`) — Wave 2 Slice 2 — 2026-12-12**

- Verified live across `TR-D2` (`/projects/`, `/es/projects/`) and `TR-D3` (`/projects/naia/`) in headless Chromium across `night`, `dmg`, and `day` themes; screenshots saved under `docs/redesign/screenshots/TR-D4/library-{night,dmg,day}-1280.png`; confirmed `.tr-cart--bob` animation pauses cleanly (`none`) under `?fx=0` and `?motion=reduced`. Pure-CSS theme-reactive shells remain active on `.tr-cart` across all 3 themes, while `TR-F3`'s `80×96` PNG-8 sprites & `shells-sheet.json` are staged in `assets/img/cartridges/` for `TR-E5` 3D cartridges and optional `.tr-cart__sprite` enhancement.

---

### TR-D5 — Screenshot lightbox

- **Priority:** P1 | **Size:** S | **Wave:** 2 | **Lane:** L3 | **Depends:** D3 | **Closes:** F-10
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Add an accessible native `<dialog>` screenshot viewer on Game pages with keyboard navigation, touch swipe support, and crisp integer-scale rendering for pixel-art screenshots.

**Context.** Legacy `project.html` displays static screenshots with no zoom or keyboard gallery. `../02-ux-strategy-and-ia.md §5.2` requires a keyboard-accessible `<dialog>` lightbox with pixel-perfect scaling (`../03-art-direction.md §4`).

**Do.**

1. Create `_includes/components/lightbox.html` containing:
   - `<dialog class="tr-lightbox" data-lightbox aria-modal="true" aria-labelledby="tr-lightbox-title">`
   - Header bar with screenshot title/alt (`#tr-lightbox-title`), counter (`1 / N`, `aria-live="polite"`), and Close button (`type="button"`, `data-lightbox-close`, `aria-label` from `game.lightbox_close`).
   - Stage `<figure class="tr-lightbox__stage">` holding `<img class="tr-lightbox__img" data-lightbox-img alt="">` and `<figcaption class="tr-lightbox__caption" data-lightbox-caption></figcaption>`.
   - Previous (`◀`) and Next (`▶`) `<button type="button">` controls (`data-lightbox-prev`, `data-lightbox-next`, ≥ 44×44 px tap targets).
2. Create `assets/css/components/lightbox.css` (`@layer components`):
   - Dialog styled as `.tr-panel` with `--tr-void-900` 85 % backdrop (`::backdrop`).
   - Centered stage with dark checkerboard/void mat and responsive controls (`position: relative` so controls never overlap caption).
   - Respect `html[data-motion="reduced"]` (no open/close fade/pop transition).
3. Implement `assets/js/ui/lightbox.js` (vanilla ES module, initialized when `[data-lightbox]` and `[data-lightbox-trigger]` exist):
   - Intercepts clicks on `[data-lightbox-trigger]` (`e.preventDefault()`), populates item array from triggers on the page (`src`, `alt`, `pixel === 'true'`), opens via `dialog.showModal()`, stores `lastFocusedEl` and focuses Close or Next button cleanly; on `close` event, restores focus to `lastFocusedEl`.
   - **Integer-scale pixel-art rule**:
     - When `item.pixel === true`, add `.tr-pixel` (`image-rendering: pixelated`) and after `img.decode()` / `load` (using `naturalWidth` & `naturalHeight`), compute `stageBox` available width/height and set `scale = Math.max(1, Math.floor(Math.min(stageW / natW, stageH / natH)))` and explicit inline pixel dimensions (`width: natW * scale + 'px'`, `height: natH * scale + 'px'`). Recompute on `window.resize` while open.
     - When `item.pixel === false`, remove `.tr-pixel` and reset explicit sizing so CSS `max-width: 100%; max-height: 75vh; object-fit: contain;` smooth-scales painterly/3D screenshots.
   - **Keyboard**: `Esc` (native `<dialog>` close), `ArrowLeft` (prev), `ArrowRight` (next), `Home` (first), `End` (last).
   - **Touch swipe**: listen for `pointerdown` / `pointerup` (or `touchstart` / `touchend`) on `.tr-lightbox__stage`; if `Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5`, advance next (`dx < 0`) or prev (`dx > 0`).
   - Backdrop click (event target === `<dialog>`) closes cleanly; calls `sfx.play('select' | 'move' | 'back')`.
4. Add lightbox labels (`lightbox_close`, `lightbox_prev`, `lightbox_next`, `lightbox_counter`) to `_data/i18n/{en,es}.yml` under `game.*` and append CSS/JS to `_data/assets.yml`.

**Files (owns).**

- `_includes/components/lightbox.html` (create)
- `assets/css/components/lightbox.css` (create)
- `assets/js/ui/lightbox.js` (create)
- `_data/assets.yml` (append)
- `_data/i18n/{en,es}.yml` (append `game.lightbox_*`)
- _Reads:_ `_layouts/game.html` (TR-D3), `assets/js/core/sfx.js`

**Acceptance.**

- [x] Clicking any screenshot opens `<dialog>` via `showModal()`, traps focus inside, and restores focus to the exact triggering link on close (`Esc`, button, or backdrop click).
- [x] `ArrowLeft`, `ArrowRight`, `Home`, `End`, and touch swipe navigate cleanly between screenshots and update the `aria-live="polite"` counter.
- [x] Pixel-art screenshots (`pixel: true`) render at an exact integer scale (`1×`, `2×`, `3×`, …) with `.tr-pixel`; 3D/painterly screenshots (`pixel: false`) render smoothly without `.tr-pixel`.
- [x] With JS disabled (Tier 0), clicking a screenshot thumbnail navigates directly to the full-size image file.
- [x] Works across `night`, `dmg`, `day`, `forced-colors: active`, and 360px–1920px viewports.

**Fallback / a11y notes.** Native `<dialog>.showModal()` supplies built-in focus trapping and `Esc` dismissal across all modern browsers; Tier 0 falls back to standard `<a href>` links rendered by TR-D3.

**Out of scope.** Pinch-to-zoom pan math or multi-image gallery carousels outside `<dialog>`.

**Handoff.**

- Mounted automatically by `_layouts/game.html` (TR-D3); optionally reusable by TR-H4 (`Console` theme gallery) if `data-lightbox-trigger` hooks are added.

**Handoff note — TR-D5 — Wave 2 Slice 2 (L3b) — 2026-12-12**

- Delivered `_includes/components/lightbox.html` (mounted in `_layouts/game.html`), `assets/css/components/lightbox.css` (registered in `_data/assets.yml`), and `assets/js/ui/lightbox.js` (wired in `core/main.js`). Verified via 5/5 unit tests and live Jekyll game page build.

---

### TR-D6 — Per-game OG card generator

- **Priority:** P1 | **Size:** M | **Wave:** 3 | **Lane:** L3 | **Depends:** D1, F2 | **Closes:** F-07
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build `tools/make-og.mjs` using `sharp` and an SVG template to generate crisp 1200×630 Open Graph cards (studio default + per-game EN/ES cards) with Jersey 15 typography, and wire `og_image` into `_projects/*.md`.

**Context.** Currently `<meta property="og:image">` reuses the square `tamal-rosita-logo.png` across every page (`../01-audit.md` F-07), so shared game links show no game cover or title. See `../02-ux-strategy-and-ia.md §7`, `../05-assets.md §2.1` (B-05), `§2.4` (C-05).

**Do.**

1. Create `tools/make-og.mjs` (Node ESM, dev-only, using `sharp` + `js-yaml`) and a minimal fontconfig helper `tools/fontconfig-og.conf` pointing Fontconfig to the self-hosted font directory:
   - **Font loading for `sharp` (`librsvg` / Pango) — critical requirement**: `sharp` rasterizes SVGs through `librsvg`, which ignores CSS `@font-face` WOFF2 data URIs on many systems and relies on Fontconfig + Pango. Therefore:
     1. Ensure an uncompressed OFL `Jersey15-Regular.ttf` master is kept in `_source/fonts/` (or extracted from TR-A3's Google Fonts source; never published under `assets/`).
     2. Create `tools/fontconfig-og.conf` (`<fontconfig><include ignore_missing="yes">/etc/fonts/fonts.conf</include><dir>./_source/fonts</dir></fontconfig>`) and have `tools/make-og.mjs` set `process.env.FONTCONFIG_FILE` (pointing to resolved `tools/fontconfig-og.conf`) **before** dynamically importing `sharp`!
     3. Run a preflight check inside `make-og.mjs` (e.g. `fc-match "Jersey 15"` or render-pixel assertion) and fail loudly with setup instructions if Fontconfig cannot resolve `"Jersey 15"` — never silently fall back to system sans-serif.
     4. Document this font-loading flow in `tools/make-og.mjs` header comments and `../05-assets.md` / `09-maintenance.md` (via Handoff).
2. Design the 1200×630 SVG + `sharp` composition pipeline:
   - **Background**: deep Night Arcade gradient (`#150E28` → `#1C0D2F`), perspective synthwave horizon grid (`#7B3FBF` at low alpha), stepped border frame (`#402563`), and studio mascot (`assets/img/brand/mascot-tamal-256.png` from TR-F2) / wordmark badge in corner.
   - **Studio default card** (`assets/img/og/default.png` and `assets/img/og/default.webp`): mascot + wordmark + `"Experimental Games for Weird Souls."` in Jersey 15.
   - **Per-game cards** (`assets/img/og/<ref>-<lang>.png` and `.webp` for every non-`hidden` game in `_projects/*.md`; wire `.png` as `og_image` in front matter because WhatsApp/Twitter/Slack crawlers handle PNG reliably while keeping `.webp` for on-site embeds):
     - Left panel (420×378, exact 10:9 ratio): `game.cover` composited with `sharp` (`fit: 'cover'`, position matching `cover_focus`, `kernel: 'nearest'` when `cover_pixel: true`, `lanczos3` otherwise) inside a stepped cartridge frame.
     - Right panel: game `title` in **Jersey 15** (auto-wrapped to max 2 lines, XML-escaped `& < > ' "`), `description` hook (max 2–3 lines, Atkinson or clean legible fallback), platform/year pills, and bottom CTA pill `"▶ Play on itch.io"` (EN) / `"▶ Jugar en itch.io"` (ES).
   - Compress PNG output (`palette: true, compressionLevel: 9` or `quality: 90`) and assert **every generated file is ≤ 250 KB** (to satisfy `05 §3 #7` `check-assets.mjs`).
3. Wire `og_image: /assets/img/og/<ref>-<lang>.png` into all non-`hidden` `_projects/*.md` files (idempotent script flag `--write-frontmatter` or manual/scripted YAML update without reformatting Markdown bodies).
4. Verify `tools/validate-games.mjs` (TR-D1) passes with all generated `og_image` paths present.

**Files (owns).**

- `tools/make-og.mjs` (create)
- `tools/fontconfig-og.conf` (create)
- `assets/img/og/*.{png,webp}` (create default + per-game EN/ES cards)
- `_projects/*.md` (update `og_image:` front matter)
- _Reads:_ `_source/fonts/Jersey15-Regular.ttf` (ensure present in `_source/` via TR-A3 handoff), `assets/img/brand/*` (TR-F2), `assets/img/covers/*` (TR-F9)

**Acceptance.**

- [ ] `node tools/make-og.mjs` generates `assets/img/og/default.png` and `assets/img/og/<ref>-{en,es}.png` at exact `1200×630` pixels for every non-`hidden` game.
- [ ] Generated images visually render **Jersey 15** (verified by preflight font check + manual inspection of sample cards in EN & ES, including `áéíóúñ¡¿`).
- [ ] Every generated file under `assets/img/og/` is ≤ 250 KB.
- [ ] `_projects/*.md` have matching `og_image` values and `node tools/validate-games.mjs` exits `0`.
- [ ] Rendered HTML `<head>` for `/`, `/projects/naia/`, and `/es/projects/naia/` outputs `<meta property="og:image">` pointing to the 1200×630 PNG (`TR-B6` integration).

**Fallback / a11y notes.** OG cards are metadata only (zero runtime client weight). Keeping PNG format guarantees compatibility across Discord, WhatsApp, Slack, Facebook, and X/Twitter crawlers.

**Out of scope.** Modifying `_includes/seo.html` (owned by TR-B6 / L1) or running image generation inside GitHub Pages CI (must run locally and commit outputs per `04 §1`).

**Handoff.**

- Request `TR-A3` (L1) to keep the uncompressed `Jersey15-Regular.ttf` master in `_source/fonts/` alongside `assets/fonts/*.woff2`.
- Confirm with `TR-B6` (L1) that `_includes/seo.html` resolves `og:image` and `twitter:image` via `page.og_image | default: '/assets/img/og/default.png' | absolute_url`.
- Attach 3 sample generated OG PNGs (`default.png`, `naia-en.png`, `el-tesoro-de-boturini-es.png`) under `docs/redesign/screenshots/TR-D6/`.

---

## Bugs

- [x] S1 — `test:lh` (`TR-D3`/`TR-D4`): On mobile `/projects/naia/`, `CLS = 0.0722 > 0.05` (`<section class="tr-container tr-game-section" aria-labelledby="tr-game-specs-head">` shifts during load) and the LCP cover image (`<img class="tr-cart__img tr-pixel" ... loading="lazy">`) uses `loading="lazy"` (`LCP = 2407 ms`) — repro: `npm --prefix tools run test:lh` (`tools/reports/lh-projects-naia-mobile.json`) — found by QA (`TR-I1`) 2026-12-13. **Fixed 2026-12-13:** added `eager=true` (`loading="eager" fetchpriority="high"`) on `_layouts/game.html` hero cartridge (`_includes/components/cartridge.html`), metric-matched `'Press Start 2P Fallback'` (`fonts.css`/`tokens.css`), and mobile `.tr-game-badges { min-height: 4.5rem }` (`game.css`); verified on `/projects/naia/` mobile Lighthouse (`cls: 0`, `shifts: []`, `perf: 95`, `a11y: 100`, `lcpMs: 2387`).
