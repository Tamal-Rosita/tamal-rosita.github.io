# 02 — UX Strategy & Information Architecture

> Owner of this doc: UX lead agent / project owner. Changes here must be logged in `10-decisions.md`.

## 1. Goals

| #   | Goal                                                                                                     | How the redesign serves it                                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| G1  | **First 5 seconds communicate "retro arcade / Game Boy indie studio"** and give one obvious next action. | Title-screen hero with the tamal mascot, tagline, a blinking `▶ START` CTA.                                                                |
| G2  | **Visitors stay a few more seconds, then a few more minutes.**                                           | Game-select carousel (playful, tactile), jam timeline, console showcase, tiny toys.                                                        |
| G3  | **Visitors return.**                                                                                     | "What's new" strip, local profile with trophies, welcome-back greeting, devlog + feed, a 30-second mini-game with a persistent high score. |
| G4  | **Every game is findable, playable and shareable.**                                                      | Full 15-game catalog, filters, "Play now" CTA to itch.io, per-game OG images.                                                              |
| G5  | **Tell the custom-console story** (Raspberry Pi, EmulationStation theme).                                | Dedicated `/console/` page + home teaser.                                                                                                  |
| G6  | **Never exclude anyone.** The beautiful version must degrade to a fast, readable, accessible one.        | Tiered rendering (`04-…`), DOM-first, effect settings, reduced motion.                                                                     |

### Audience (proxy personas)

| Persona                       | Arrives from           | Wants                                          | Design implication                                                  |
| ----------------------------- | ---------------------- | ---------------------------------------------- | ------------------------------------------------------------------- |
| **Jam player "Ana"**          | itch.io, jam page      | Quickly find _something to play for 5 minutes_ | Games above the fold; "Play" CTA ≤ 2 clicks; no engine jargon.      |
| **Retro fan "Marco"**         | Instagram/TikTok video | Aesthetic, nostalgia, hardware                 | Hero + console page; shareable moments; theme switcher (DMG green). |
| **Peer dev / press "Lena"**   | Search, social         | Credits, team, contact, press assets           | About page, press kit, clear contact/social.                        |
| **Low-end phone user "Luis"** | Link in chat app       | Page loads fast, text readable                 | Tier-0 baseline < 250 KB, big tap targets.                          |
| **Assistive-tech user "Sam"** | Any                    | Navigate and read everything                   | Semantic HTML, focus order, no motion traps.                        |

## 2. Core concept — "Boot into the Tamal Station"

The website _is_ the studio's own handheld/console booting up. This unifies the three existing brand surfaces (itch.io profile, EmulationStation theme, website) under one metaphor, replacing the unrelated "room with lamps" metaphor (F-08).

```mermaid
flowchart LR
  A[Visitor lands] --> B{First visit this session?}
  B -- yes --> C[Boot overlay ≤ 2.5 s, skippable]
  B -- no --> D
  C --> D[Title screen / Hero]
  D --> E[Game Select carousel]
  E --> F[Game page]
  F -->|Play| G[itch.io]
  E --> H[Library with filters]
  D --> I[Console showcase]
  D --> J[Jam timeline - Save Files]
  D --> K[Team - Player Select]
  K --> L[About]
```

Vocabulary (use consistently in UI copy and class names; EN / ES):

| Concept         | EN label                  | ES label                    | Notes                                      |
| --------------- | ------------------------- | --------------------------- | ------------------------------------------ |
| Home hero       | Title Screen              | Pantalla de título          | CTA: `▶ START` / `▶ INICIAR`               |
| Games list      | Games / Game Select       | Juegos / Selección de juego | Nav label "Games" (URL stays `/projects/`) |
| Custom hardware | Console / Tamal Station\* | Consola / Tamal Station\*   | \*working name, see D-03                   |
| Team            | Player Select             | Selección de jugador        |                                            |
| Jams            | Save Files                | Partidas guardadas          | Timeline of jam entries                    |
| News            | What's New                | Novedades                   |                                            |
| Settings        | Options                   | Opciones                    |                                            |
| 404             | GAME OVER — Continue?     | GAME OVER — ¿Continuar?     |                                            |
| Social CTA      | Insert Coin               | Inserta moneda              |                                            |

## 3. Site map

URLs are **kept** to preserve inbound links/SEO; new URLs are additive.

```
/                      Home (title screen + sections)             [redesigned]
/projects/             Game Library (filters, search)              [redesigned; nav label "Games"]
/projects/<slug>/      Game page                                   [redesigned]
/console/              Custom console / EmulationStation showcase  [NEW]
/about                 Studio, team, collaborations                [redesigned]
/news/                 Devlog index (stretch, TR-G4)               [NEW, optional]
/press/                Press kit (stretch, TR-H5)                  [NEW, optional]
/404.html              GAME OVER page + mini-game entry            [NEW]
/feed.xml              Atom feed for devlog                        [NEW, jekyll-feed]
/es/…                  Spanish mirror of everything above
```

## 4. Home page structure (top → bottom)

Each section is an include in `_includes/home/` so agents can work in parallel (see ownership in `06-backlog.md`).

```
┌─────────────────────────────── HUD NAV (sticky) ───────────────────────────────┐
│ [mascot] TAMAL ROSITA      GAMES · CONSOLE · ABOUT        [EN|ES] [♪] [⚙ Options]│
└─────────────────────────────────────────────────────────────────────────────────┘
S1  TITLE SCREEN (100svh)      wordmark, tagline, ▶ START, "Play on itch.io"
    bg: shader grid + stars + steaming tamal mascot (Tier 2) / CSS-painted equivalent (Tier 0-1)
S2  GAME SELECT                featured carousel (cartridges), selected game info panel:
                               title, 1-line hook, platform badges, ▶ PLAY / Details
S3  WHAT'S NEW                 3 latest items from _data/news.yml; NEW badge if newer than lastVisit
S4  TAMAL STATION (console)    looped boot clip in a CRT frame + 2 lines + CTA "See the console"
S5  SAVE FILES (jam timeline)  horizontal level-map of jams 2018→2026; each node = game
S6  PLAYER SELECT              team as character-select tiles (4 members) + collaborators
S7  INSERT COIN (footer CTA)   follow on itch/Instagram/TikTok; language; mini-game launcher
FOOTER                         tagline, © year, links, Options, privacy note
```

### Hero (S1) content spec

- Wordmark: bitmap logo image (never retyped in a font — see `03-art-direction.md` §Typography).
- Tagline: _Experimental Games for Weird Souls._ (already in i18n `footer.tagline` → promote to `home.tagline`).
- Sub-line (confirmed, D-04): "Arcade-style & Game Boy games made in Mexico. Now running on our own consoles and handhelds." (EN; ES translated by H1).
- CTAs: primary `▶ START` (smooth-scroll to S2, `#games`), secondary `Play on itch.io ↗`.
- A "press any key" hint: any key / tap = skip the boot overlay and scroll to S2.

### Game Select (S2) behaviour

- Source: `site.projects` filtered by `lang` and `featured: true`, ordered by `order`.
- DOM is a `<ul>` of `<li><a class="tr-game-card">…</a></li>`: works with no JS (horizontal scroll-snap list).
- JS enhances: selected card centered/enlarged, info panel updates (`aria-live="polite"`), keyboard ←/→/Enter, gamepad D-pad/A, swipe on touch.
- Tier 2 mirrors the same DOM data in a 3D cartridge carousel on the canvas (the DOM remains the accessible truth).

## 5. Other pages

### 5.1 Game Library (`/projects/`)

- Filter chips (progressive enhancement; without JS all games are listed, grouped by year): Platform (Game Boy, Browser, Arduboy, PC/Godot, VR/VRM), Type (Jam, Full game, Tool), Language (EN/ES/…), "Playable in browser".
- Search box (client-side, simple substring over title + tags + description).
- Sort: Newest (default), A–Z.
- Card = cartridge component (D4) with year ribbon + jam badge (e.g. `GGJ 2024`).
- Cards link to the game page; secondary "Play ↗" button on hover/focus.
- Empty state: "No cartridges match. Blow on the contacts?" (EN) — humour fits brand.

### 5.2 Game page (`/projects/<slug>/`)

1. Hero: cartridge + title + tagline + sticky `▶ PLAY` (itch link) CTA.
2. "Spec sheet" panel: Platform, Engine, Year, Jam, Players, Controls, Languages, Play time, Status.
3. Description (Markdown body) in readable body font (Atkinson), max-width 65ch.
4. Screenshots with lightbox (keyboard accessible, `<dialog>`), pixel-perfect scaling.
5. Credits + licence note (asset credits already present for SPR64).
6. "Next cartridge / Previous cartridge" navigation + 3 related games.
7. Share: copy-link button (Web Share API when available).

### 5.3 Console page (`/console/`) — NEW

- Hero: photo of the custom Raspberry-Pi / Batocera console (`GamePi_Custom_BatoceraLinux.jpg`, provided in Wave 0 per D-05) running the EmulationStation theme.
- "Boot sequence" scrubber: the splash video / frame sequence as a scroll-driven section.
- Hardware showcase & Shorts: 3 YouTube Shorts (`yt_video_list.txt` → `_data/console.yml`) embedded as privacy-enhanced click-to-load facades (`youtube-nocookie.com`) so zero third-party bytes load before click.
- Theme gallery: boot, loading, system select, game list screens (from `assets/splash`).
- Specs & status (hardware, firmware/theme name, roadmap "Coming soon / Prototype / Available").
- CTA: follow for updates (itch/Instagram), optional email link (no newsletter backend — D-08).
- Theme download: **no download CTA** per D-06 ("Follow for updates" only).

### 5.4 About (`/about`)

- Story (Who we are / Mission, shortened), "Stats" panel replacing the emoji skill cards (Game Dev, Pixel Art, Audio, Story as RPG-style stat bars or icon tiles in the pixel icon set, not emoji).
- Player Select team tiles (hover = idle animation; focus = same).
- Collaborations list, Connect section.

### 5.5 404

- "GAME OVER — Continue? 9 8 7…" countdown that returns to home; button "Insert coin" launches the mini-game (TR-G2).

## 6. Navigation & wayfinding

- **HUD nav (top, sticky, auto-compact on scroll):** logo (home), Games, Console, About, language toggle, sound toggle, Options.
- **Mobile:** top HUD collapses to logo + Options; a **bottom tab bar** (Home, Games, Console, About) sits in thumb reach. Tap targets ≥ 48 CSS px.
- **Button-hint bar (desktop, pointer-fine only):** bottom strip like EmulationStation: `◀ ▶ Browse · Ⓐ Select · Ⓑ Back · START Options`. Appears when the carousel is focused or a gamepad connects. Hidden for touch.
- **Keyboard:** all interactions reachable with Tab; `←/→` in carousel; `Esc` closes dialogs; `O` toggles Options (when no input focused); skip link "Skip to content" first in DOM.
- **Gamepad (Gamepad API, JS only):** D-pad/stick = move focus in carousel/lists, A = activate, B = back/close, Start = Options.
- **Language:** switch preserves page via a `ref` key shared by translations (fix F-05); falls back to the language home with a toast "Not translated yet".
- **Scroll:** native scroll only; no scroll-jacking. Sections use `scroll-margin-top` for sticky nav. Smooth scrolling gated by `prefers-reduced-motion`.

## 7. Return-visit & delight systems (ethical by design)

No dark patterns: nothing forces, nags, or gates content. All persistence is local (`localStorage`), explained in the Options dialog, and clearable with one button.

| System                      | Behaviour                                                                                                                                                                                                            | Storage                   | Issue    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | -------- |
| **Welcome back**            | On 2nd+ visit show a small toast: "Welcome back, Player 1. 2 new things since 12 Dec." Auto-dismiss 6 s.                                                                                                             | `tr.profile.v1.lastVisit` | TR-G5    |
| **What's New**              | News strip items newer than lastVisit get a `NEW` badge.                                                                                                                                                             | same                      | TR-G4/G5 |
| **Trophies**                | Cosmetic achievements: _First Boot_, _Theme Hopper_ (tried all 3 themes), _Cart Collector_ (viewed 5 games), _Night Owl_ (visited 00:00–05:00 local), _Konami_, _High Scorer_. A trophy shelf in the Options dialog. | `tr.profile.v1.trophies`  | TR-G1/G3 |
| **Mini-game "Tamal Catch"** | One-button, 30 s, catch falling tamales on the plate; high score saved. Launch from footer "Insert coin" and 404. Canvas 2D, works on all tiers.                                                                     | `tr.profile.v1.hiscores`  | TR-G2    |
| **Easter eggs**             | Konami code → temporary rainbow CRT; click mascot → steam puff + blip; `?` key opens "Cheat codes" list.                                                                                                             | –                         | TR-G3    |
| **Feed / devlog**           | Atom feed so people can follow without social media.                                                                                                                                                                 | –                         | TR-G4    |
| **Share cards**             | Per-game OG images (1200×630) so each game link looks great in chats.                                                                                                                                                | –                         | TR-D6    |

## 8. Content rules

- Voice: warm, playful, a bit weird ("Weird Souls"), never corporate. Short sentences. Spanish is **not** a literal translation: adapt jokes (TR-H1).
- Every user-facing string lives in `_data/i18n/{en,es}.yml` (existing convention) — no hard-coded copy in templates.
- Every image has meaningful alt text or `alt=""` + `aria-hidden` if decorative.
- Game descriptions: first sentence is the hook (≤ 140 chars) and is reused for cards/OG.

## 9. Success metrics (proposed — baseline from GA4 first, see audit §4)

| Metric                            | Source                                | Proposed target (relative to baseline)          |
| --------------------------------- | ------------------------------------- | ----------------------------------------------- |
| Avg. engagement time per session  | GA4                                   | +50 %                                           |
| Pages / session                   | GA4                                   | +40 %                                           |
| Returning-user rate (30 d)        | GA4                                   | +25 %                                           |
| Outbound click-through to itch.io | GA4 event `itch_click` (TR-I6)        | +60 %                                           |
| LCP (mobile p75)                  | Lighthouse/CrUX                       | ≤ 2.0 s (Tier 0 path)                           |
| Accessibility score               | Lighthouse                            | ≥ 95                                            |
| Effects-off usage                 | `tr.settings` event (anonymous count) | Monitor only (signals if effects are too heavy) |
