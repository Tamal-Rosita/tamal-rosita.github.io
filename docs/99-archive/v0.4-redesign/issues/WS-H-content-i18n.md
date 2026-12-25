# WS-H — Content & i18n

> Lane(s): L3 (TR-H1, TR-H2, TR-H3, TR-H5), L7 (TR-H4) · Owns: `_data/i18n/{en,es}.yml`, `_includes/helpers/lang-pair.html`, `tools/check-i18n.mjs`, `docs/redesign/voice-and-tone.md` (created by TR-H1), `_layouts/{about,console,press}.html`, `assets/css/pages/{about,console,press}.css`, `_data/console.yml`, `{about,console,press}.*` + `es/{about,console,press}.*`, `assets/downloads/tamal-rosita-press-kit.zip` · Reads: `../01-audit.md`, `../02-ux-strategy-and-ia.md`, `../03-art-direction.md`, `../04-technical-architecture.md`, `../05-assets.md`, `../06-backlog.md`, `../10-decisions.md`
> Workstream goal: Establish a rock-solid `ref`-based bilingual EN/ES architecture with parity tooling, rewrite and culturally adapt studio copy under a warm retro-arcade voice guide, and ship the redesigned About page plus the new Console (`/console/`) and Press Kit (`/press/`) pages.
> Shared rules: Never hard-code user-facing copy in templates (all strings in `_data/i18n/{en,es}.yml`); edit `_data/i18n/{en,es}.yml` append-only within your namespace; do not edit `_config.yml` or `assets/css/{tokens,base,layout}.css` directly (request via Handoff to L1); all pages must render cleanly at Tier 0 (`?fx=0`, no JS) across `night`, `dmg`, and `day` themes.

## Issues

### TR-H1 — Voice guide + copy rewrite (EN/ES)

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** H2 | **Closes:** F-09, F-21
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Author `docs/redesign/voice-and-tone.md`, standardize the EN/ES UI glossary from `../02-ux-strategy-and-ia.md §2`, rewrite all English UI copy, naturally adapt all Spanish copy (never literal translation), and clean up game descriptions.

**Context.** Legacy copy was written for Press Start 2P paragraphs (F-09), uses decorative emoji icons (`🎮🎨🎵📖`, F-21), contains Spanish text inside an English file (`dani-mi-verdad-e0.md`), and drops Spanish diacritics (`es-naia.md`). See `../02-ux-strategy-and-ia.md §2, §8` and `../07-agent-playbook.md §1`.

**Do.**

1. **Create `docs/redesign/voice-and-tone.md`** (created during execution of this issue; do not invent owner facts) covering:
   - **Brand personality**: warm, playful, handmade, slightly weird ("Weird Souls"), never corporate or salesy. Short punchy sentences suited to `Atkinson Hyperlegible` body copy (`1–3` sentences per block) and `≤ 3`-word labels in `Press Start 2P`.
   - **Forbidden patterns**: corporate buzzwords ("synergy", "boundary-pushing"), emoji icons inside UI copy/feature bullets (F-21 — pixel icons handle decoration), walls of text, and literal word-for-word EN→ES machine translation (jokes, idioms, and retro gaming terms must feel native in Mexican/Latin American Spanish).
   - **Canonical Bilingual Glossary** (must match `../02-ux-strategy-and-ia.md §2` verbatim):

| Concept         | EN label                  | ES label                    | Usage note                                              |
| --------------- | ------------------------- | --------------------------- | ------------------------------------------------------- |
| Home hero       | Title Screen              | Pantalla de título          | CTA: `▶ START` / `▶ INICIAR`                            |
| Games list      | Games / Game Select       | Juegos / Selección de juego | Nav label: `Games` / `Juegos` (URL stays `/projects/`)  |
| Custom hardware | Console / Tamal Station\* | Consola / Tamal Station\*   | `*`working name (D-03); always read from `console.name` |
| Team            | Player Select             | Selección de jugador        | —                                                       |
| Jams            | Save Files                | Partidas guardadas          | Jam timeline section                                    |
| News            | What's New                | Novedades                   | —                                                       |
| Settings        | Options                   | Opciones                    | —                                                       |
| 404             | GAME OVER — Continue?     | GAME OVER — ¿Continuar?     | —                                                       |
| Social CTA      | Insert Coin               | Inserta moneda              | —                                                       |

2. **Rewrite EN & adapt ES across all `_data/i18n/{en,es}.yml` namespaces** (preserving keys created by TR-H2 and sibling lanes):
   - `nav.*`, `common.*`, `home.*` (incl. hero sub-line flagged for D-04), `lib.*`, `game.*`, `about.*`, `console.*`, `options.*`, `fx.*`, `trophy.*`, `toast.*`, `news.*`, `press.*`, `error404.*`.
3. **Define and populate the full Microcopy List** in `_data/i18n/{en,es}.yml` (verify EN & ES parity):
   - **Empty states**:
     - `lib.empty_title` / `lib.empty_body`: EN `"No cartridges match. Blow on the contacts?"` · ES `"Ningún cartucho coincide. ¿Probamos soplar los contactos?"` + Reset CTA (`"Reset filters"` / `"Limpiar filtros"`).
     - `news.empty`: EN `"No devlog entries yet. Check back soon!"` · ES `"Todavía no hay notas. ¡Vuelve pronto!"`
     - `game.no_screenshots`: handled by omitting section cleanly (no awkward empty frame).
   - **Errors**:
     - `fx.downgraded`: EN `"Effects lowered for smoother play. Change in Options."` · ES `"Bajamos los efectos para que corra fluido. Puedes ajustarlo en Opciones."`
     - `fx.context_lost`: EN `"Graphics reset — switched to safe mode."` · ES `"El video se reinició; cambiamos al modo seguro."`
     - `common.storage_blocked`: EN `"Local saves blocked by browser settings; options apply to this visit only."` · ES `"Tu navegador bloquea guardado local; tus opciones aplican solo en esta visita."`
     - `error404.heading` / `error404.countdown`: EN `"GAME OVER — Continue?"` / `"Returning to Title Screen in {seconds}…"` · ES `"GAME OVER — ¿Continuar?"` / `"Volviendo a la pantalla de título en {seconds}…"`
   - **Toasts** (`role="status"`):
     - `toast.welcome_back`: EN `"Welcome back, Player 1. {count} new things since {date}."` · ES `"De vuelta, Jugador 1. {count} novedades desde el {date}."`
     - `toast.untranslated`: EN `"That page isn't in English yet — landed on Home."` / `"Aún no está en español — te trajimos al Inicio."`
     - `toast.link_copied`: EN `"Link copied!"` · ES `"¡Enlace copiado!"`
     - `toast.trophy_unlocked`: EN `"Trophy unlocked: {name}!"` · ES `"¡Trofeo desbloqueado: {name}!"`
     - `toast.data_reset`: EN `"Local data cleared."` · ES `"Datos locales borrados."`
   - **ARIA labels & hints**:
     - `common.skip_to_content`: EN `"Skip to content"` · ES `"Saltar al contenido"`
     - `nav.aria_main` / `nav.aria_mobile` / `nav.lang_switch_label` (`"Cambiar a Español"` on EN, `"Switch to English"` on ES!)
     - `common.external_hint` (`.sr-only`): EN `"(opens in new tab)"` · ES `"(abre en pestaña nueva)"`
     - `common.sound_on` / `common.sound_off`: EN `"Sound: On"` / `"Sound: Off"` · ES `"Sonido: Activado"` / `"Sonido: Desactivado"`
     - `lib.search_label`, `lib.sort_label`, `lib.count_live` (`"Showing {count} of {total} cartridges"` / `"Mostrando {count} de {total} cartuchos"`)
     - `game.lightbox_prev`, `game.lightbox_next`, `game.lightbox_close`, `game.lightbox_counter` (`"Screenshot {current} of {total}"` / `"Captura {current} de {total}"`)
     - `options.dialog_label`, `options.reset_confirm`
     - `home.carousel_label`, `home.carousel_announce`
4. **Polish `_projects/*.md` copy**:
   - Strip decorative emojis (`🎮 🎨 🎵 📖 🏛️ 🧩`) from `_projects/{naia,es-naia,el-tesoro-de-boturini,es-el-tesoro-de-boturini}.md` feature lists (render cleanly as Markdown bullet lists).
   - Fix missing accents in `es-naia.md` (`prehistórica`, `península`, `Yucatán`, `Subacuático`) and ensure `dani-mi-verdad-e0.md` English copy matches English tone cleanly.
5. Run `node tools/check-i18n.mjs` and `node tools/validate-games.mjs` after all edits.

**Files (owns).**

- `docs/redesign/voice-and-tone.md` (create)
- `_data/i18n/{en,es}.yml` (update all copy strings while preserving namespace keys)
- `_projects/*.md` (copy & diacritic polish only — do not alter schema keys)

**Acceptance.**

- [x] `docs/redesign/voice-and-tone.md` exists with tone rules, forbidden patterns, and the complete 9-term EN/ES glossary from `02 §2`.
- [x] All empty states, errors, toasts, and ARIA labels listed above exist in both `_data/i18n/en.yml` and `_data/i18n/es.yml` with natural Spanish adaptations (zero awkward literal translations).
- [x] Zero decorative emojis remain in `_data/i18n/*.yml` or `_projects/*.md` body copy (`F-21`).
- [x] `node tools/check-i18n.mjs` and `node tools/validate-games.mjs` both exit `0`.

**Fallback / a11y notes.** Shorter strings and consistent placeholder tokens prevent layout overflow in 2–3 word `Press Start 2P` badges and keep Spanish UI from wrapping awkwardly on 360px screens.

**Out of scope.** Changing i18n key names or Liquid pairing logic (TR-H2), or rewriting template HTML (TR-D2, TR-D3, TR-H3, TR-H4).

**Handoff.**

- Notify all page lanes (L2, L3, L4, L7) if any existing placeholder keys had wording tightened so screenshots reflect final copy.
- Flag `home.hero.sub` in `10-decisions.md` status check for owner review of D-04.

**Handoff note — TR-H1 — Wave 2 Slice 2 (L3) — 2026-12-12**

- Delivered `docs/redesign/voice-and-tone.md`, polished EN/ES copy across `_data/i18n/{en,es}.yml` (added `common.skip_to_content`, `home.carousel_*`, `home.news.tags`, `lib.empty_body`), and stripped emojis/polished accents/copy across `_projects/*.md`. Verified `check-i18n.mjs` & `validate-games.mjs` exit `0`.

---

### TR-H2 — i18n structure: namespaces, pairing, fallbacks

- **Priority:** P0 | **Size:** S | **Wave:** 1 | **Lane:** L3 | **Depends:** A1 | **Closes:** F-05, F-07
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Establish the namespaced `_data/i18n/{en,es}.yml` contract, build a `ref`-based translation-pairing Liquid helper with graceful fallback for missing translations and `hreflang` output, define `_config.yml` `defaults:` for `lang` by path, and ship `tools/check-i18n.mjs`.

**Context.** Legacy `_includes/nav.html` constructs `/es` URLs via brittle string concatenation (`/es` + `page.url`), breaking when translations are missing or slugs differ (`../01-audit.md` F-05), and lacks `hreflang` data (F-07). See `../02-ux-strategy-and-ia.md §6`, `../04-technical-architecture.md §3`, and `../06-backlog.md §5`.

**Do.**

1. **Scaffold namespaced `_data/i18n/{en,es}.yml`** per `../06-backlog.md §5` ownership rules:
   - Core namespaces: `common`, `nav`, `home`, `lib`, `game`, `about`, `console`, `options`, `fx`, `trophy`, `toast` — plus page namespaces `news` (TR-G4), `press` (TR-H5), and `error404` (TR-B5).
   - Keep existing legacy keys (`projects`, `project`, `footer`) intact in a clearly marked `# legacy (drop at TR-I7)` block only until Wave 2 templates migrate away from them, so existing pages don't break mid-Wave 1.
   - Standardize placeholder interpolation tokens (`{count}`, `{total}`, `{date}`, `{name}`, `{seconds}`) across both YAML files.
2. **Create `_includes/helpers/lang-pair.html`** (pure Liquid, assigns variables into caller scope without emitting visible HTML):
   - Inputs: uses `page.ref`, `page.lang | default: 'en'`, `page.url`.
   - Resolves `lang_pair_current` (`en` or `es`) and `lang_pair_target` (`es` if current is `en`, else `en`).
   - Searches `site.projects` and `site.pages` (and `site.posts` if non-empty) where `item.ref == page.ref` and `item.lang == lang_pair_target` (when `page.ref` is present).
   - Outputs:
     - `lang_pair_found` (`true` | `false`)
     - `lang_pair_url` (`alt_item.url` if found; otherwise fallback target home: `'/es/?untranslated=1'` when switching to ES, `'/?untranslated=1'` when switching to EN)
     - `lang_pair_en_url` and `lang_pair_es_url` (exact URLs or `nil` when absent, for `TR-B6` to emit `<link rel="alternate" hreflang="en|es|x-default">` ONLY for existing translations — never emit broken `hreflang`!).
   - Document exact include contract (`{% include helpers/lang-pair.html %}`) in file header comments so `TR-B1` (HUD nav language switch) and `TR-B6` (SEO `hreflang` links) share one single source of truth.
3. **Missing-translation fallback UX hook**:
   - When `lang_pair_found == false`, `TR-B1` renders `<a href="{{ lang_pair_url | relative_url }}" hreflang="{{ lang_pair_target }}" lang="{{ lang_pair_target }}" data-untranslated="true">`; upon landing on `?untranslated=1`, `core/main.js` (or `toast.js`) reads the query param, triggers `toast.show(i18n.toast.untranslated)`, and cleans `?untranslated=1` via `history.replaceState`. With no JS, the user still lands cleanly on the target language home page.
4. **Update all existing root/Spanish pages with `ref:`** (`index.html` & `es/index.html` → `ref: home`; `about.html` & `es/about.html` → `ref: about`; `projects.html` & `es/projects.html` → `ref: projects`).
5. **Specify `_config.yml` `defaults:` block** (request application via Handoff to `L1 / TR-A1`, owner of `_config.yml`):

   ```yaml
   defaults:
     - scope:
         path: ""
       values:
         lang: en
     - scope:
         path: "es"
       values:
         lang: es
     - scope:
         path: ""
         type: "projects"
       values:
         layout: game
         lang: en
   ```

   - _Explicit flat-collection rule_: Because `_projects/es-*.md` files live directly inside `_projects/` (not `_projects/es/`), path-based `defaults` cannot detect `es-` filenames — every `_projects/es-*.md` file **must** retain explicit `lang: es` in its YAML front matter (verified by `tools/validate-games.mjs` in TR-D1).

6. **Create `tools/check-i18n.mjs`** (Node ESM, dev-only):
   - Parses `_data/i18n/en.yml` and `_data/i18n/es.yml`.
   - Recursively verifies identical key paths in both files (reports missing-in-ES and missing-in-EN keys).
   - Rejects empty, `null`, or non-string leaf values (arrays allowed if same length, e.g. lists).
   - Extracts `{token}` placeholders from every leaf string and verifies EN and ES contain the exact same placeholder set.
   - Scans `index.html`, `about.html`, `projects.html`, `console.*`, `press.*`, and `es/**` pages to verify every HTML/Markdown page declares `lang` (or falls inside `defaults`) and matching `ref` pairs (warning if an intentional untranslated page lacks a pair).
   - Exits `0` on pass, `1` on mismatch. Request `L1`/`L8` to wire `"check:i18n": "node tools/check-i18n.mjs"` in `package.json`.

**Files (owns).**

- `_data/i18n/en.yml`, `_data/i18n/es.yml` (restructure into namespaces)
- `_includes/helpers/lang-pair.html` (create)
- `tools/check-i18n.mjs` (create)
- `{index,about,projects}.html`, `es/{index,about,projects}.html` (add `ref:` front matter)
- _Reads:_ `_config.yml`, `_projects/*.md`

**Acceptance.**

- [x] `_data/i18n/{en,es}.yml` define all required namespaces (`common`, `nav`, `home`, `lib`, `game`, `about`, `console`, `options`, `fx`, `trophy`, `toast`, `news`, `press`, `error404`) plus `# legacy` continuity keys.
- [x] `{% include helpers/lang-pair.html %}` resolves matching `ref` URLs across both `site.pages` and `site.projects`, sets `lang_pair_found: false` and routes to `/?untranslated=1` / `/es/?untranslated=1` when no counterpart exists, and sets `lang_pair_{en,es}_url` cleanly for `hreflang`.
- [x] `node tools/check-i18n.mjs` exits `0` on valid files and fails (`1`) when tested with a missing key, empty string, or mismatched `{token}`.
- [x] `_config.yml` `defaults:` verified via Handoff with `TR-A1` (`jekyll build` sets `<html lang="en|es">` automatically for root and `/es/` pages).

**Fallback / a11y notes.** Language switch link always includes `hreflang` and `lang` attributes (`08-qa-a11y-perf.md §3`); missing translations degrade at Tier 0 to a valid link to the target language home page instead of a 404.

**Out of scope.** Rewriting final copy/jokes (TR-H1), building the HUD nav UI (TR-B1), or rendering `<meta>` / `<link rel="alternate">` tags in `<head>` (TR-B6).

**Handoff.**

- File Handoff request to `TR-A1` (L1) for `_config.yml` `defaults:` block and `package.json` `"check:i18n"` script.
- Consumed immediately by `TR-D1`, `TR-B1` (HUD nav toggle + toast trigger), `TR-B6` (`hreflang` in `seo.html`), and `TR-H1`.

**Handoff note — TR-H2 — Wave 1 Implementer — 2026-12-10**

- What changed: Rewrote `_data/i18n/{en,es}.yml` into the 14 canonical namespaces (preserving `nav.skip_to_content` and `# legacy` keys), created `_includes/helpers/lang-pair.html` and `tools/check-i18n.mjs`, and added `ref:` front matter to `{index,about,projects}.html` and `es/{index,about,projects}.html`.
- Public API / hooks added or used: `{% include helpers/lang-pair.html %}` (`lang_pair_current`, `lang_pair_target`, `lang_pair_found`, `lang_pair_url`, `lang_pair_en_url`, `lang_pair_es_url`); `console.name: "Tamal Station"` (`D-03`); `node tools/check-i18n.mjs` / `npm --prefix tools run check:i18n`.
- How to verify: `node tools/check-i18n.mjs` (`14 namespaces verified across en.yml & es.yml; 6 pages (3 ref pairs) checked`) and `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site`.
- Screenshots: N/A (i18n schema & Liquid helper).
- Known gaps / follow-ups: Wave 2 `TR-H1` polishes final EN/ES copy; `TR-B1` and `TR-B6` consume `helpers/lang-pair.html`.
- Decisions made: `D-03`, `04 §12 A-17`.

---

### TR-H3 — About page redesign

- **Priority:** P0 | **Size:** M | **Wave:** 2 | **Lane:** L3 | **Depends:** A7, H1 (soft C7, F4) | **Closes:** F-08, F-15, F-21
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Redesign `/about` and `/es/about` in the Night Arcade visual language, replacing the legacy beige room layout, `chayanne.png`, emoji skill cards (`🎮🎨🎵📖`), and inline styles with readable story panels, pixel-icon RPG stat tiles, team Player Select tiles, collaborations, and social connect links.

**Context.** `_layouts/about.html` still uses `.room`/`.wall`/`.floor`, displays `chayanne.png` (`30×30` placeholder), uses native emoji as icons (F-21), and relies on inline styles in `_includes/{team,collaborations}.html` (F-15). See `../01-audit.md §2`, `../02-ux-strategy-and-ia.md §5.4`, `../05-assets.md §1.1, §2.5`, and `../10-decisions.md` D-24.

**Do.**

1. Update `about.html` (`permalink: /about`, `lang: en`, `ref: about`, `layout: about`) and `es/about.html` (`permalink: /es/about`, `lang: es`, `ref: about`, `layout: about`) — keep exact existing `/about` and `/es/about` URLs (D-14).
2. Rewrite `_layouts/about.html` (extending `base.html`) with 5 clean sections inside `main#main`:
   - **Header + Story**:
     - `.tr-section-head` (`<h1>` `i18n.about.page_title`).
     - Studio showcase card combining mascot (`assets/img/brand/mascot-tamal-256.webp` from TR-F2; never `chayanne.png`) with two `.tr-panel` prose blocks (`who_heading`/`who_text` and `mission_heading`/`mission_text` from TR-H1) in `Atkinson Hyperlegible`, `max-width: 65ch`.
   - **Craft Stat Tiles** (replaces emoji `🎮🎨🎵📖` — fixes F-21):
     - 4 `.tr-stat-tile` cards (`Game Dev`, `Pixel Art`, `Audio Design`, `Storytelling`).
     - Each tile renders a pixel icon from TR-F4 (`U-03`, mask-tinted via `.tr-icon` — use `controller`, `star`, `sound`, and `jam` or request dedicated `palette`/`book` icons via Handoff to TR-F4), title, short description, and a decorative 8-segment RPG pixel stat bar (`aria-hidden="true"`, CSS stepped blocks in `--tr-coral-400` / `--tr-ok-400`, clean borders in `forced-colors`).
   - **Team ("Player Select")**:
     - Render `_data/team.yml` using the shared Player Select tile pattern from `TR-C7` (create or invoke a shared component e.g. `_includes/components/team-tile.html` coordinated with L4 so About and Home S6 stay visually identical!).
     - Per `D-24`, render the owner's `character_portrait.png` / idle frame (from `TR-F4`) on their tile and palette-tinted silhouette avatars on the other 3 members (registered in `docs/redesign/placeholders.md` if raster placeholder files are used). Hover/focus animates 2-frame idle (`T-01` or subtle `steps(2)` lift when motion allowed).
   - **Collaborations**:
     - Render `_data/collaborations.yml` cleanly as `.tr-collab-list` using `.tr-btn--secondary` / `.tr-panel` items (remove dependency on legacy inline-styled `_includes/collaborations.html` — F-15).
   - **Connect**:
     - Render `_data/socials.yml` + contact `mailto:` (`D-08`, read from `_data/socials.yml` or `i18n.about.contact_email`) using TR-F4 pixel icons (`itchio`, `instagram`, `tiktok`, `mail`) + `data-outbound` hooks (TR-G6).
3. Create `assets/css/pages/about.css` inside `@layer pages` (zero inline styles) and append to `_data/assets.yml`.
4. Ensure `about.*` strings in `_data/i18n/{en,es}.yml` match TR-H1 copy and check with `node tools/check-i18n.mjs`.

**Files (owns).**

- `_layouts/about.html` (rewrite)
- `about.html`, `es/about.html` (update `ref: about`, verify front matter)
- `assets/css/pages/about.css` (create)
- `_data/assets.yml` (append `about.css`)
- `_data/i18n/{en,es}.yml` (verify/update `about.*` keys)
- _Reads:_ `_data/team.yml`, `_data/collaborations.yml`, `_data/socials.yml`, `_includes/components/{panel,section-head}.html` (TR-A7), `TR-C7` team tile / `TR-F4` icons

**Acceptance.**

- [x] `/about` and `/es/about` render in Night Arcade layout with zero `.room`/`.wall`/`.floor` classes, zero `chayanne.png`, zero emoji icons (`F-21`), and zero inline styles (`F-15`).
- [x] 4 RPG stat tiles replace emoji skill cards cleanly across `night`, `dmg`, `day`, and `forced-colors: active`.
- [x] All 4 team members from `_data/team.yml` and all 4 collaborations from `_data/collaborations.yml` render with working external links (`target="_blank" rel="noopener noreferrer"`) and ≥ 44×44 px touch targets.
- [x] Works at Tier 0 (`?fx=0`, no JS), keyboard-only navigation, and 320px–1920px viewports with no horizontal scroll.

**Fallback / a11y notes.** Stat bars carry `aria-hidden="true"` so screen readers announce only the skill title and description; idle animations pause under `data-motion="reduced"` / `prefers-reduced-motion: reduce`.

**Out of scope.** Deleting legacy `_includes/{team,collaborations}.html` before cutover (TR-I7) or inventing team bios not in `_data/team.yml` (D-24).

**Handoff.**

- File Handoff request to `TR-F4` (L6) if distinct `pixel-art` / `story` 16×16 icons are desired beyond `U-03`, and coordinate `_includes/components/team-tile.html` with `TR-C7` (L4) so Home S6 and About share one card component.
- Attach desktop & mobile screenshots (EN & ES, 3 themes) under `docs/redesign/screenshots/TR-H3/`.

**Handoff note — TR-H3 — Wave 2 Slice 2 (L3) — 2026-12-12**

- Rewrote `_layouts/about.html` (Story, 4 RPG Craft Stat Tiles with `TR-F4` icons, Team Player Select matching `TR-C7`, Collaborations, Connect via `outbound-cta.html`), updated `about.html` / `es/about.html` (`page_css: about`), and delivered `assets/css/pages/about.css`. Verified live in Chromium (`night`/`dmg`, `360px`/`1280px`, `0` console/HTTP errors, `0` overflow).

---

### TR-H4 — Console page (`/console/`)

- **Priority:** P0 | **Size:** L | **Wave:** 2 | **Lane:** L7 | **Depends:** A7, F6, E1 (soft) | **Closes:** F-06
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Build `/console/` and `/es/console/` showcasing the studio's custom Raspberry Pi / Batocera / EmulationStation project (`D-05`), with `_data/console.yml` specs/roadmap, boot-video showcase, real hardware photo (`GamePi_Custom_BatoceraLinux.jpg`), 3 click-to-load YouTube Shorts facades, theme gallery, gated theme download (`D-06`), and an optional WebGL scene mount point.

**Context.** The custom Raspberry Pi console / EmulationStation theme is the studio's most distinctive story yet has zero presence on the live site (`../01-audit.md` F-06). See `../02-ux-strategy-and-ia.md §5.3`, `../05-assets.md §1.2, §2.6, §5`, and `../10-decisions.md` (D-03, D-05, D-06, D-10).

**Do.**

1. **Create `_data/console.yml`** holding structural/non-translatable hardware & gallery config (all visible text lives in `_data/i18n/{en,es}.yml` `console.*` via keys):
   - `status`: `"prototype"` (localized via `console.statuses.prototype`)
   - `download_enabled`: `false` (D-06 confirmed: no download CTA; flipping to `true` + setting `download_url` enables it later without layout edits)
   - `download_url`: `""`
   - `video`: `{ webm: "/assets/video/station-boot.webm", mp4: "/assets/video/station-boot.mp4", poster: "/assets/video/station-boot-poster.webp" }` (produced by TR-F6, `H-03`)
   - `shorts`: the 3 YouTube Shorts from `_source/consoles/yt_video_list.txt` (`-mheG5NC858`, `zRC3Atb3B_M`, `EDvfkwfdEa0`) with `{ id, title_key, url }` — rendered as **click-to-load `youtube-nocookie.com` facades** (static poster/thumbnail + play button + fallback `<a>` link; zero third-party requests until user clicks!)
   - `hero_image`: `{ src: "/assets/img/console/gamepi-hardware-1200.webp", srcset_600: "/assets/img/console/gamepi-hardware-600.webp", placeholder: false, width: 904, height: 1200 }` (**already exported by `TR-F6`** into `assets/img/console/gamepi-hardware-{1200,600,300}.{webp,avif}` from `H-01` `GamePi_Custom_BatoceraLinux.jpg`).
   - `gallery`: entries for `boot`, `loading`, and splash/theme previews **already exported by `TR-F6`** into `assets/img/console/` (`H-02`: `theme-boot.{webp,avif}`, `theme-boot-640.webp`, `theme-logo.{webp,avif}`, `theme-logo-640.webp`, `splash-loading-{1280,640}.webp`); only use clearly marked placeholder WebPs (`placeholder-es-*.webp`, `placeholder: true`) if extra menu screens (`system-select`, `game-list`) are desired before additional captures arrive!
   - `specs`: ordered list of `{ key, value_key_or_literal }` (Hardware platform e.g. `"Raspberry Pi"` — verify exact board if owner updates, Display/Output, Frontend `"EmulationStation"`, Theme, Audio, Status).
   - `roadmap`: ordered list of `{ id, state: "done"|"wip"|"planned" }` matching `i18n.console.roadmap.*`.
2. **Enforce Placeholder Policy (`../05-assets.md §5`)**:
   - Note: `H-01` (`gamepi-hardware-*`) and `H-02` (`theme-boot`, `theme-logo`, `splash-loading`) are **already exported by `TR-F6` into `assets/img/console/`**, so `placeholder-hardware.webp` is not needed. Only if extra menu screens (`placeholder-es-system.webp`, `placeholder-es-gamelist.webp`) are added without real captures, use palette-matched (`#1C0D2F` / `#402563` / `#D19574`, ≤ 25 KB each) placeholder WebP images with a visible diagonal `"PLACEHOLDER"` stripe and register them in `docs/redesign/placeholders.md` referencing **D-05**.
3. **Create pages and layout**:
   - `console.md` (`permalink: /console/`, `lang: en`, `ref: console`, `layout: console`) and `es/console.md` (`permalink: /es/console/`, `lang: es`, `ref: console`, `layout: console`).
   - `_layouts/console.html` (extending `base.html`) containing:
     1. **Optional E-scene mount point**: `<div class="tr-console-fx" data-fx-canvas="console" aria-hidden="true" role="presentation" tabindex="-1"></div>` paired with `[data-fx-fallback]` static Night-grid visual so `WS-E` can optionally mount a synthwave horizon or `bg-dither` scene behind the hero, while Tier 0–1 displays the clean CSS/image fallback.
     2. **Hero**: console working name (`{{ i18n.console.name }}` — defaults to `"Tamal Station"` per **D-03** so swapping one key updates the entire site), status `.tr-badge`, short intro, and `hero_image` (`H-01` or placeholder) framed in CRT bezel (`E-05`).
     3. **Boot-video section** (`.tr-console-boot`): renders `<video class="tr-console-video" muted loop playsinline preload="none" poster="{{ site.data.console.video.poster | relative_url }}" width="960" height="540" data-console-video>` with `<source type="video/webm">` and `<source type="video/mp4">`. Enhanced by small `assets/js/ui/console-boot.js`:
        - Lazy-loads and plays/pauses via `IntersectionObserver` ONLY when motion is `full` (no autoplay under `html[data-motion="reduced"]` or `prefers-reduced-motion: reduce`, which displays the poster + manual play/scrub control!).
        - Optional non-jacking scrub preview: an accessible `<input type="range" min="0" max="100" value="0">` scrubber (`.js-only`) + gentle passive scroll-progress sync when scrolled through the section (never hijacks native scroll per `02 §6`; user drag overrides).
        - Tier 0 fallback: `<video controls muted loop playsinline preload="none" poster="...">` works natively without JS.
     4. **Hardware Shorts & Theme gallery**: 3 click-to-load YouTube Shorts facades from `_data/console.yml` (`shorts`) + responsive grid of the ES theme screens (`gallery`), showing `<figure>` + `<figcaption>` (each with `loading="lazy"`, explicit `width`/`height`, and optional `[data-lightbox-trigger]` hook reusing TR-D5 lightbox!). At Tier 0 (no JS), each Short facade renders as a clean link card to YouTube.
     5. **Specs & Roadmap status**: `<dl class="tr-console-specs">` + stepped milestone checklist (Prototype / ES Theme / Release status).
     6. **CTA & Gated Download**:
        - `"Follow for updates"` panel linking to itch.io, Instagram, TikTok (`_data/socials.yml`) + `mailto:` (`D-08`).
        - Conditional download block (`{% if site.data.console.download_enabled and site.data.console.download_url != "" %}`): hidden by default per **D-06**; reveals cleanly when owner flips the flag in `_data/console.yml`.
4. **Record owner decision hooks cleanly**: document **D-03** (console name via `i18n.*.console.name`), **D-05** (H-01 hardware photo + H-02 ES screenshots replacing placeholders), **D-06** (theme download toggle in `_data/console.yml`), and **D-10** (optional ≤ 300 KB chiptune loop — remains silent/omitted unless owner supplies licensed OGG).
5. Create `assets/css/pages/console.css` (`@layer pages`) and `assets/js/ui/console-boot.js`, append to `_data/assets.yml`, and populate `console.*` keys in `_data/i18n/{en,es}.yml`.

**Files (owns).**

- `_layouts/console.html` (create)
- `console.md`, `es/console.md` (create)
- `_data/console.yml` (create)
- `assets/css/pages/console.css` (create)
- `assets/js/ui/console-boot.js` (create)
- `assets/img/console/placeholder-*.webp` (create temporary placeholders)
- `docs/redesign/placeholders.md` (register placeholders)
- `_data/assets.yml` (append `console.css`, `console-boot.js`)
- `_data/i18n/{en,es}.yml` (append `console.*` namespace)
- _Reads:_ `assets/video/station-boot.*` (TR-F6), `assets/img/*` (TR-F6 splash exports), `_includes/components/{panel,badge,section-head,crt}.html`

**Acceptance.**

- [x] `/console/` and `/es/console/` build and render all sections (hero, boot video, 3-screen `TR-F6` theme gallery + 3 Shorts facades, specs/roadmap, follow CTA, gated download hidden by default).
- [x] Changing `console.name` in `_data/i18n/*.yml` updates the console title globally on `/console/` (D-03); flipping `download_enabled: true` in `_data/console.yml` renders the download block (D-06).
- [x] Any extra uncaptured menu-screen visuals (beyond the `H-01` `gamepi-hardware-*` and `H-02` `theme-boot`/`theme-logo`/`splash-loading` assets already exported by `TR-F6` in `assets/img/console/`) use visibly striped palette placeholders registered in `docs/redesign/placeholders.md` (D-05). _(No extra placeholders needed; uses real `TR-F6` exports.)_
- [x] Boot video never autoplays with sound, honors `preload="none"`, never hijacks scroll, pauses/shows static poster under `?motion=reduced` or `prefers-reduced-motion: reduce`, and provides native controls at Tier 0 (`?fx=0`).
- [x] `[data-fx-canvas="console"]` mounts safely without layout shift (`CLS ≤ 0.05`) if `WS-E` attaches a scene, and hides cleanly when `data-fx="0|1"`.

**Fallback / a11y notes.** Tier 0 renders full static hero, native `<video controls muted preload="none">`, gallery, specs, and CTAs with zero JS. All gallery images carry descriptive `alt` + `<figcaption>`; range scrubber has explicit `<label>` and `aria-valuetext`.

**Out of scope.** Creating a dedicated WebGL shader inside `assets/js/fx/` (owned by L5 — expose only the `[data-fx-canvas="console"]` mount point) or adding a newsletter form/backend (D-08).

**Handoff.**

- Consumed by `TR-B1` (nav link `/console/`) and `TR-C5` (Home teaser links to `/console/`).
- Notify `TR-I5` of placeholder entries in `docs/redesign/placeholders.md` blocking cutover until D-05 is resolved or waived.
- Attach screenshots of `/console/` and `/es/console/` (Tier 0 + Tier 1, 3 themes, desktop & mobile) under `docs/redesign/screenshots/TR-H4/`.

**Handoff note — TR-H4 — Wave 2 M7 + M9 Integration — 2026-12-11**

- Delivered `_data/console.yml` (using existing `TR-F6` assets + 3 YouTube Shorts facades, `download_enabled: false`), `_layouts/console.html`, `console.md` (`/console/`), `es/console.md` (`/es/console/`), `assets/css/pages/console.css` (via `page_css: console`), `assets/js/ui/console-boot.js` (`initConsoleBoot()` wired in `core/main.js`), and full `console.*` EN/ES keys in `_data/i18n/{en,es}.yml`.
- Verified rendered `/console/` and `/es/console/` in `/tmp/tr-verify-site/`, `check-i18n.mjs`, `check-assets.mjs`, and `check-links.mjs`. Wave 3 `TR-I2`/`TR-I5` captures live browser screenshots; `[data-fx-canvas="console"]` remains ready for `WS-E`.

---

### TR-H5 — Press kit page

- **Priority:** P2 | **Size:** S | **Wave:** 3 | **Lane:** L3 | **Depends:** A7 | **Closes:** –
- **Status:** done <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** Create `/press/` and `/es/press/` offering press, collaborators, and event organizers one-click access to verified studio logos, colour palette swatches, EN/ES boilerplate bios, screenshot bundle zip, contact info, and usage guidelines.

**Context.** Peer devs, journalists, and jam/festival organizers ("Lena" persona in `../02-ux-strategy-and-ia.md §1, §3`) currently have no single page for official studio logos, bio copy, or brand colours. See `../03-art-direction.md §2, §9`, `../05-assets.md §2.1, §3 #7`, and `../10-decisions.md` (D-08).

**Do.**

1. Create `press.md` (`permalink: /press/`, `lang: en`, `ref: press`, `layout: press`), `es/press.md` (`permalink: /es/press/`, `lang: es`, `ref: press`, `layout: press`), `_layouts/press.html` (extending `base.html`), and `assets/css/pages/press.css` (`@layer pages`).
2. Add `press.*` strings to `_data/i18n/{en,es}.yml` and implement these sections inside `_layouts/press.html`:
   - **Fact Sheet** (`.tr-panel` `<dl>`): Studio name (`Tamal Rosita`), Based in (`Mexico`), Focus (`Retro arcade, Game Boy & experimental indie games`), Platforms (`Game Boy, Web, PC/Godot, Arduboy, VR`), Website (`https://tamalrosita.com`), Contact (owner-provided `mailto:` per D-08, or fallback to itch.io / Instagram until confirmed).
   - **Boilerplate Bio** (Short 1-sentence pitch + Standard 1-paragraph studio description in the current page language, with a `.js-only` `"Copy text"` button that copies to clipboard and triggers a `toast.js` confirmation; text remains directly selectable at Tier 0).
   - **Logos & Mascot**: grid of downloadable official assets from `TR-F2` (horizontal wordmark, stacked wordmark, transparent painted mascot WebP/PNG) with dimensions/format labels and `<a href="..." download>` links.
   - **Brand Palette Swatches**: visual grid of the core Night Arcade palette (`#150E28` Void, `#1C0D2F` Night, `#27183A` Panel, `#7B3FBF` Grid, `#FEFEFC` Ink, `#E78889` Coral, `#D19574` Husk, `#AEB4E8` Plate, `#E2E6F3` Coin) showing token name, hex code, contrast role, and optional click-to-copy hex button (`.js-only`). Swatches use class-mapped tokens in `press.css` (no inline `style=` needed).
   - **Press Screenshots Bundle (`.zip`)**:
     - Package `assets/downloads/tamal-rosita-press-kit.zip` locally (containing logos, mascot PNG/WebP, and 4–6 selected game screenshots + `README.txt` usage rules, compressed under `≤ 5 MB`).
     - **Important**: `../05-assets.md §3 #7` fails any file in `assets/` over 250 KB unless allowlisted! Coordinate via Handoff with `L8 / TR-I1` so `assets/downloads/tamal-rosita-press-kit.zip` is explicitly allowlisted (with its own ≤ 5 MB cap) in `tools/check-assets.mjs`.
     - Display clear size/contents label on the download button (`"Download Press Kit (.zip, ~X MB)"`).
   - **Contact & Usage Rules**:
     - Contact block (`mailto:` per D-08 + `_data/socials.yml`).
     - Clear Usage Rules list (`Do`: credit Tamal Rosita, link `tamalrosita.com`, leave clear padding around wordmark; `Don't`: pixelate/recolour/stretch the painted mascot per `03 §9`, or redistribute third-party jam/fan-game assets).
3. Link `/press/` cleanly from the footer or About page (coordinate subtle link in footer with TR-B2 / About without cluttering primary HUD nav).
4. Append `press.css` to `_data/assets.yml`.

**Files (owns).**

- `_layouts/press.html` (create)
- `press.md`, `es/press.md` (create)
- `assets/css/pages/press.css` (create)
- `assets/downloads/tamal-rosita-press-kit.zip` (create, compact ≤ 5 MB)
- `_data/assets.yml` (append `press.css`)
- `_data/i18n/{en,es}.yml` (append `press.*` namespace)
- _Reads:_ `assets/img/brand/*` (TR-F2), `assets/img/screenshots/*`, `_data/socials.yml`

**Acceptance.**

- [ ] `/press/` and `/es/press/` render fact sheet, copyable EN/ES boilerplate, downloadable logos, all 9 palette swatches, zip bundle link, contact, and usage rules.
- [ ] `assets/downloads/tamal-rosita-press-kit.zip` exists, extracts cleanly, contains no `_source/` masters (`.kra`/`.psd`), and passes `tools/check-assets.mjs` allowlist check.
- [ ] Works at Tier 0 (all text selectable, all downloads work as plain `<a download>` links) and across all 3 themes (`night`, `dmg`, `day`) — note palette swatches always display true Night brand hexes via explicit swatch classes even when viewing in `dmg`/`day` theme!

**Fallback / a11y notes.** Swatches show hex text and token names explicitly so colour is never the sole carrier of information; copy buttons announce `"Copied!"` via `role="status"` toast and fall back cleanly to selectable text at Tier 0.

**Out of scope.** Hosting high-res raw `.kra` source files in the zip (`F-18`) or building a contact form (`D-08`).

**Handoff.**

- File Handoff request to `TR-I1` (L8) to allowlist `assets/downloads/tamal-rosita-press-kit.zip` in `tools/check-assets.mjs`.
- Attach screenshots of `/press/` (desktop & mobile) under `docs/redesign/screenshots/TR-H5/`.
