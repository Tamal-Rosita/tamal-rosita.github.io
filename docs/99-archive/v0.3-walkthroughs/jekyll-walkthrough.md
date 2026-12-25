# Tamal Rosita — Jekyll Migration Walkthrough (Archived `v0.1.0`–`v0.3.x`)

> **Archived historical record (`v0.1.0`–`v0.3.x`).** For the current `v0.4.0+` setup & workflows, see [../../01-guides/01-developer-guide.md](../../01-guides/01-developer-guide.md).

## What Was Done

Successfully migrated the Tamal Rosita website from a static single-page HTML site to a multi-page **Jekyll** site with **Google Analytics** tracking. The site is served via GitHub Pages with zero additional CI/CD.

### New Files Created

| File                                                                                                                                | Purpose                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [`Gemfile`](file:///home/dorito/Developer/web/tamal-rosita.github.io/Gemfile)                                                       | GitHub Pages gem dependency                      |
| [`_config.yml`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_config.yml)                                               | Jekyll config + GA ID + `_projects` collection   |
| [`_includes/analytics.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_includes/analytics.html)                     | Google Analytics gtag.js snippet                 |
| [`_includes/head.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_includes/head.html)                               | Shared `<head>` with fonts, CSS, meta, analytics |
| [`_includes/nav.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_includes/nav.html)                                 | Retro pixel-art nav bar with hamburger menu      |
| [`_includes/footer.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_includes/footer.html)                           | Shared footer                                    |
| [`_layouts/default.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_layouts/default.html)                           | Master layout wrapping all pages                 |
| [`_layouts/project.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_layouts/project.html)                           | Individual project detail layout                 |
| [`about.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/about.html)                                                 | About page (studio info, mission, skills)        |
| [`projects.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/projects.html)                                           | Projects listing page                            |
| [`_projects/naia.md`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_projects/naia.md)                                   | NAIA game entry                                  |
| [`_projects/el-tesoro-de-boturini.md`](file:///home/dorito/Developer/web/tamal-rosita.github.io/_projects/el-tesoro-de-boturini.md) | Boturini game entry                              |
| [`.gitignore`](file:///home/dorito/Developer/web/tamal-rosita.github.io/.gitignore)                                                 | Excludes vendor/, \_site/, etc.                  |

### Modified Files

| File                                                                                | Changes                                                                                 |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [`index.html`](file:///home/dorito/Developer/web/tamal-rosita.github.io/index.html) | Added Jekyll front matter, removed HTML wrapper (now uses layout)                       |
| [`style.css`](file:///home/dorito/Developer/web/tamal-rosita.github.io/style.css)   | Added ~580 lines: nav bar, about page, projects grid, project detail, responsive styles |
| [`main.js`](file:///home/dorito/Developer/web/tamal-rosita.github.io/main.js)       | Added mobile nav toggle with outside-click-to-close                                     |

---

## Visual Results

_(Historical local session screenshots omitted from repo archive; current annotated screenshots live in `../v0.4-redesign/screenshots/v0.4.0/`.)_

---

## Google Analytics

✅ **Verified**: The tag `G-JF510QX21V` is injected on **all 5 pages** (index, about, projects, NAIA detail, Boturini detail) via the shared `_includes/analytics.html` partial.

---

## How to Add New Projects

Just create a new `.md` file in `_projects/`:

```markdown
---
layout: project
title: My New Game
cover: /assets/my-game-cover.png
link: https://tamalrosita.itch.io/my-game
description: "A short description for the card"
tagline: "An optional tagline for the hero section"
---

Full project description in Markdown here...
```

---

## Running Locally

```bash
bundle exec jekyll serve
# → http://localhost:4000
```

## Deploying

Just push to GitHub — GitHub Pages builds Jekyll automatically. No additional setup needed.
