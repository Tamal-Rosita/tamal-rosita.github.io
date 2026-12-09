# Tamal Rosita Website

Official website for **Tamal Rosita**, built with **Jekyll** and hosted on **GitHub Pages** (`tamalrosita.com`).

## Where Content Lives (Single Source of Truth)

You do **not** need to touch HTML or CSS to update site content. Each piece of information lives in one place:

| What you want to edit | File |
|---|---|
| Team members | `_data/team.yml` |
| Artistic collaborations | `_data/collaborations.yml` |
| Studio social links (TikTok, Instagram, itch.io) | `_data/socials.yml` |
| Game categories / engines | `_data/categories.yml` |
| UI text, page titles, descriptions & translations | `_data/i18n/en.yml` and `_data/i18n/es.yml` |
| Games / projects | `_projects/` (one `.md` file per language) |
| Images, covers & icons | `assets/` |
| Site URL, Google Analytics ID & Jekyll settings | `_config.yml` |

### Adding a New Game

1. Put the game's cover image in `assets/` (e.g., `assets/my-game.png`).
2. Create an English file `_projects/my-game.md`:
   ```markdown
   ---
   layout: project
   title: My Game
   description: "Short summary shown on the Projects card."
   tagline: "One-line subtitle shown on the game page."
   cover: /assets/my-game.png
   category: gameboy   # gameboy | godot | vrm
   console: gameboy    # cartridge frame style: gameboy | n64 | tv
   link: https://tamalrosita.itch.io/my-game
   lang: en
   ---

   Full game description in Markdown...
   ```
3. Create the matching Spanish file `_projects/es-my-game.md` with `lang: es` and `permalink: /es/projects/my-game/`.

## Local Development with Docker

Run the Jekyll development server without installing Ruby or Jekyll locally:

```bash
docker compose up
```

Then open [http://localhost:4000](http://localhost:4000) in your browser. Edits to pages, styles, data files, and `_config.yml` reload automatically.

If you update `Gemfile` or `Dockerfile`, rebuild the container image with:

```bash
docker compose up --build
```

## Deployment

Push to `main` — GitHub Pages automatically builds and deploys the site using the `github-pages` gem (no custom CI/CD required).
