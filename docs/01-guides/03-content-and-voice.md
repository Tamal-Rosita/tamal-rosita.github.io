# 03 — Content, Localization (EN/ES) & Brand Voice

> **Canonical copy, translation, and data-schema guide (`v0.4.0`).** Validated automatically by `node tools/check-i18n.mjs` and `node tools/validate-games.mjs`.

---

## 1. Bilingual EN / ES Structure

The website ships every route in both **English** (root `/`) and **Spanish** (`/es/`):

| Route               | English File                                | Spanish File                                      | Shared `ref:` |
| ------------------- | ------------------------------------------- | ------------------------------------------------- | ------------- |
| Home                | `index.html` (`/`)                          | `es/index.html` (`/es/`)                          | `home`        |
| Games Library       | `projects.html` (`/projects/`)              | `es/projects.html` (`/es/projects/`)              | `projects`    |
| Game Detail (`×15`) | `_projects/<slug>.md` (`/projects/<slug>/`) | `_projects/es-<slug>.md` (`/es/projects/<slug>/`) | `<slug>`      |
| Console             | `console.md` (`/console/`)                  | `es/console.md` (`/es/console/`)                  | `console`     |
| About               | `about.html` (`/about`)                     | `es/about.html` (`/es/about`)                     | `about`       |
| News / Devlog       | `news.html` (`/news/`)                      | `es/news.html` (`/es/news/`)                      | `news`        |
| Press Kit           | `press.md` (`/press/`)                      | `es/press.md` (`/es/press/`)                      | `press`       |

- **Language Switcher & `hreflang`:** `_includes/helpers/lang-pair.html` matches pages by `ref:` so switching EN ↔ ES keeps visitors on the exact corresponding page or game, and `_includes/seo.html` emits reciprocal `hreflang="en"`, `hreflang="es"`, and `hreflang="x-default"` tags.
- **UI String Namespaces (`_data/i18n/{en,es}.yml`):** All templates read user-facing text from 14 namespaces (`common`, `nav`, `home`, `lib`, `game`, `about`, `console`, `options`, `fx`, `trophy`, `toast`, `news`, `press`, `error404`). Keep keys and `{placeholder}` tokens identical across `en.yml` and `es.yml`.

---

## 2. Game Front-Matter Schema (`_projects/*.md`)

Each game consists of an English file (`_projects/<slug>.md`) and a Spanish file (`_projects/es-<slug>.md`) sharing identical structural fields (`ref`, `platform`, `console`, `type`, `year`, `status`, `play_url`, `source_url`, `featured`, `order`, `itch_only`, `hidden`, `accent`):

```yaml
---
layout: game
ref: naia
lang: en # "en" or "es"
title: "NAIA"
tagline: "A prehistoric adventure in the Yucatan peninsula"
description: "A prehistoric adventure in the Yucatan peninsula made in GB Studio." # <= 140 chars
cover: /assets/img/covers/naia.webp
cover_focus: "50% 50%"
cover_pixel: true
screenshots: [] # While empty, page displays "Come back soon for more" banner
platform: [gameboy, browser] # gameboy | browser | arduboy | pc | mobile | console | vr
engine: "GB Studio"
console: gameboy # gameboy | arcade | n64 | pc | vr | generic
type: jam # jam | full | tool
year: 2026 # 4-digit release year
jam:
  name: "MGWJ"
  year: 2026
  theme: "Underwater Cultural Heritage Conservation"
status: jam # released | jam | prototype | early-access
play_url: "https://tamalrosita.itch.io/naia"
source_url: "https://github.com/Tamal-Rosita/MGWJ2026-NAIA"
featured: true
order: 1
players: "1"
controls: "D-Pad / Arrows, A/Z to interact"
languages: [es]
playtime: "10–15 min"
accent: "--tr-plate-300" # --tr-coral-400 | --tr-husk-400 | --tr-plate-300 | --tr-coin-400 | --tr-ok-400
credits: []
license: null
itch_only: false
hidden: false
og_image: /assets/img/og/naia-en.png
permalink: /projects/naia/
---
```

---

## 3. Studio Voice & Tone Rules

- **Warm, handmade & slightly weird ("Experimental Games for Weird Souls"):** Speak like fellow indie jammers and retro hardware builders in Mexico — never corporate marketing jargon.
- **Short & scannable:**
  - `Press Start 2P` pixel labels/badges: **≤ 3 words**.
  - `Jersey 15` headings: **1–5 words**.
  - `Atkinson Hyperlegible` paragraphs: **1–3 concise sentences** (`<= 65ch`), `description` strictly **≤ 140 chars** (Featured Games info card clamps to 2 lines / 280 chars max).
- **No decorative emojis in UI strings or bullet lists:** Use our pixel SVG icon system (`{% include components/icon.html name="..." %}`) instead of emoji pictographs. Directional text glyphs (`▶`, `◀`, `←`, `→`, `↗`) are fine.
- **Natural Mexican / Latin American Spanish:** Use informal _tú_ (`Únete`, `Juega`, `Vuelve pronto`), full diacritics (`áéíóúüñ`), opening `¿` / `¡`, and natural game terms (`cruceta`, `mando`, `juego`, `navegador`). Avoid calling every game a "cartridge" in generic UI copy — reserve specific physical media names (`cartridge`, `CD`, `cassette`, `floppy disk`, `vinyl`) for each game's matching format.

### Canonical Section Vocabulary

| Surface                            | English                            | Español                                   |
| ---------------------------------- | ---------------------------------- | ----------------------------------------- |
| Primary Hero CTAs                  | `Join Discord` · `Play on itch.io` | `Únete a Discord` · `Jugar en itch.io`    |
| Home game showcase                 | `Featured Games`                   | `Juegos destacados`                       |
| Catalog (`/projects/`)             | `Games` / `Game Select`            | `Juegos` / `Selección de juego`           |
| Custom hardware (`/console/`)      | `Tamal Station`                    | `Tamal Station`                           |
| Core studio members (`/about`)     | `The Team`                         | `El equipo`                               |
| Guest & partner artists (`/about`) | `Artistic Collaborations`          | `Colaboraciones artísticas`               |
| Jam timeline (`/about`)            | `Studio Journey`                   | `Trayectoria` / `Game Jams`               |
| Social dock                        | `Find Us` / `Connect With Us`      | `Encuéntranos` / `Conéctate con nosotros` |
