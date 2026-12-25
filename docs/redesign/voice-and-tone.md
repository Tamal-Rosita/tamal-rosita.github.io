# Voice & Tone Guide — Tamal Rosita

> Canonical copy guide for UI strings, page prose, game descriptions, and EN/ES localization across `tamalrosita.com`.
> Sources: `02-ux-strategy-and-ia.md` (§2, §8), `03-art-direction.md` (§3), `10-decisions.md` (D-03, D-04).

---

## 1. Brand Personality

Tamal Rosita is an experimental indie game studio making arcade-style and Game Boy games in Mexico — and running them on our own custom consoles and handhelds.

Our voice is:

- **Warm & handmade:** We talk like fellow jammers and retro hardware tinkerers, never like a marketing department.
- **Playful & slightly weird ("Weird Souls"):** Dry humor, arcade callbacks ("Blow on the contacts?"), and honest curiosity fit right in.
- **Direct & readable:** Short sentences, plain words, zero fluff. Say what a game is, how it plays, and where to launch it.

### Typography-Aware Length Rules

- **Pixel labels (`Press Start 2P`):** **≤ 3 words** (badges, button hints, year tags, status chips). Keep labels tight so 360 px mobile views and Spanish translations never wrap awkwardly.
- **Headings & buttons (`Jersey 15`):** **1–5 words**, clear action or section name.
- **Body copy (`Atkinson Hyperlegible`):** **1–3 short sentences per block**, max `65ch` line width. Never write walls of text.
- **Game card hooks (`description` front matter):** First sentence is the hook, strictly **≤ 140 characters**, reused verbatim on game cards and Open Graph tags.

---

## 2. Tone by Context

| Surface                       | Tone                                        | Example                                                                     |
| ----------------------------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| **Title Screen & CTAs**       | Bold, inviting, arcade-classic              | `▶ START` / `▶ INICIAR` · _"Arcade-style & Game Boy games made in Mexico."_ |
| **Game Library & Cartridges** | Crisp, descriptive, playful                 | _"Rescue baby penguins thrown carelessly from a cliff. Made with Godot."_   |
| **Empty States & 404**        | Self-aware retro humor + clear escape hatch | _"No cartridges match. Blow on the contacts?"_ + `Reset filters`            |
| **Errors & Fallbacks**        | Calm, transparent, never blaming the user   | _"Effects lowered for smoother play. Change in Options."_                   |
| **Options & Local Data**      | Plain-spoken, honest, zero dark patterns    | _"Local browser storage only; never transmitted."_                          |
| **Console & Press Kit**       | Grounded, factual, tinkerer-proud           | _"Our custom Raspberry Pi handheld running Batocera Linux…"_                |

---

## 3. Forbidden Patterns

1. **No corporate buzzwords or hype clichés.**
   Never use: _synergy, boundary-pushing, cutting-edge, best-in-class, leverage, disruptive, next-gen, seamless ecosystem, unlock your potential_.
2. **No decorative emojis inside UI copy or feature bullets (`F-21`).**
   Never put `🎮`, `🎨`, `🎵`, `📖`, `🏛️`, `🧩`, `🔥`, or similar pictographs in `_data/i18n/*.yml` or `_projects/*.md` lists. Visual decoration is handled by our pixel icon set (`_includes/components/icon.html`) and cartridge art.
   _Exception:_ Functional directional/arcade glyphs supported by our self-hosted font subset (`▶`, `◀`, `←`, `→`, `↗`) are allowed in CTAs and navigation hints.
3. **No walls of text.**
   Break long descriptions into a 1–2 sentence intro plus concise Markdown bullet lists or short labeled sections.
4. **No literal word-for-word EN → ES translation.**
   Idioms, jokes, and game UI terms must sound natural in Mexican / Latin American Spanish.
5. **No hard-coded UI strings in templates.**
   Every user-facing string lives in `_data/i18n/{en,es}.yml` and is checked by `node tools/check-i18n.mjs`.
6. **No invented studio facts or personal bios.**
   Use only verified studio metadata (`_data/team.yml`, `_data/news.yml`, `_data/console.yml`, `10-decisions.md`). Always read the custom console name from `i18n.<lang>.console.name` (`"Tamal Station"` per D-03).

---

## 4. Bilingual EN / ES Rules

- **Spanish register:** Friendly, informal _tú_ (`Vuelve pronto`, `Prueba limpiar los filtros`, `Tus preferencias`). Natural Mexican / Latin American Spanish vocabulary (`ratón` or `mouse` only where needed for clarity, `cruceta` for D-pad, `cartucho` for cartridge, `ranura` for slot, `pantallas` for screens).
- **Spanish punctuation & casing:**
  - Always include opening `¿` and `¡` (`¿Continuar?`, `¡Enlace copiado!`).
  - Always include full diacritics (`á, é, í, ó, ú, ü, ñ`).
  - Use **sentence case** for Spanish section headings (`¿Quiénes somos?`, `Cartuchos destacados`, `Nuestras misiones`) rather than English Title Case, except on proper nouns, game titles, and canonical glossary labels where styled as UI tabs.
- **Placeholder parity:** Keep `{count}`, `{total}`, `{date}`, `{name}`, `{seconds}`, `{title}`, `{index}`, `{current}` tokens identical between `en.yml` and `es.yml`.
- **Untranslated fallback:** Keep `toast.untranslated` synced verbatim with `assets/js/core/main.js` (`UNTRANSLATED_COPY`).

---

## 5. Canonical Bilingual Glossary

Use these exact labels consistently across UI copy, navigation, section headings, and templates (from `02-ux-strategy-and-ia.md §2`):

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

---

## 6. Game Copy Checklist (`_projects/*.md`)

- `tagline`: One crisp phrase capturing the hook or genre; no emojis.
- `description`: ≤ 140 characters; plain sentence; used on cards and meta tags.
- Body copy:
  - English files (`<slug>.md`) must be written entirely in English (game titles excepted).
  - Spanish files (`es-<slug>.md`) must be written entirely in natural Spanish with full accents.
  - Feature lists and controls use plain Markdown bullets (`- ...`), zero decorative emojis.
  - Preserve all YAML front-matter keys and shared pair fields (`node tools/validate-games.mjs`).
