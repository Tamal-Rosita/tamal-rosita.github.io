# 08 — QA, Accessibility & Performance Plan

> Executed by lane L8 (issues TR-I1…I4), with per-issue checks by every lane. Results are stored in `docs/redesign/results/` (create on first run). Commands are provided by TR-I1.

## 1. Test matrix

| Dimension   | Values                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Pages       | `/`, `/projects/`, a game page (NAIA + one jam game), `/console/`, `/about`, `/news/`, `/404.html`, `/styleguide/` (+ `/es/…` mirrors) |
| Viewports   | 360×740, 768×1024, 1280×800, 1920×1080                                                                                                 |
| Themes      | night, dmg, day                                                                                                                        |
| Tiers       | 0 (no JS), 1, 2, 3 (`?fx=`)                                                                                                            |
| Languages   | EN, ES                                                                                                                                 |
| Inputs      | mouse, touch, keyboard-only, gamepad (Xbox/PlayStation layout)                                                                         |
| Preferences | default, `prefers-reduced-motion`, `prefers-color-scheme: light/dark`, `forced-colors`, Save-Data                                      |
| Browsers    | Chrome/Edge (current), Firefox (current), Safari 17+ (macOS + iOS), Samsung Internet, one low-end Android (Chrome)                     |

Not every combination is run manually: automated screenshots cover pages × viewports × themes × tiers (TR-I1); manual passes focus on inputs, preferences and browsers.

## 2. Fallback verification (TR-I2)

| #     | Scenario                | How                                                         | Pass criteria                                                                                                                             |
| ----- | ----------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| FB-1  | No JavaScript           | DevTools → disable JS                                       | All pages readable; nav, carousel (scroll-snap), library list, game links work; no empty gaps where JS content would be; theme follows OS |
| FB-2  | JS, no WebGL2           | `?fx=1` and Chrome flag `--disable-gpu` / `--disable-webgl` | FX bundle never requested (Network); hero static + canvas-2D stars; no console errors                                                     |
| FB-3  | Reduced motion          | OS setting / `?motion=reduced`                              | No boot overlay, no parallax/bob/flicker/scroll-smoothing; transitions ≤ 100 ms; carousel still operable                                  |
| FB-4  | Save-Data / 2G          | DevTools network emulation + `Save-Data: on`                | Tier ≤ 1; first load ≤ 250 KB                                                                                                             |
| FB-5  | Context loss            | `WEBGL_lose_context.loseContext()` in console               | Scene replaced by static hero within 1 frame; toast; Options → Retry works                                                                |
| FB-6  | FX chunk fails          | block `/assets/js/fx/*`                                     | Silent fallback to Tier 1; no unhandled rejection                                                                                         |
| FB-7  | Slow GPU                | Chrome CPU 6× throttle + software GL                        | Governor downgrades within ~5 s; toast shown; FPS ≥ 30 after                                                                              |
| FB-8  | Storage blocked         | Private mode / disable cookies                              | Site works; settings per-page-load; no exceptions                                                                                         |
| FB-9  | Print                   | Print preview                                               | Black on white content only, no canvases/overlays/HUD                                                                                     |
| FB-10 | Forced colors           | Windows High Contrast / emulation                           | Borders visible, text legible, decoration removed                                                                                         |
| FB-11 | Back/forward cache      | navigate away/back                                          | FX resumes or restores static; no duplicate canvases                                                                                      |
| FB-12 | Tab hidden / off-screen | switch tab / scroll past hero                               | rAF paused (verify via `?debug=fx` frame counter)                                                                                         |

## 3. Accessibility checklist (target WCAG 2.2 AA)

- [ ] Landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, logical heading order.
- [ ] Skip-to-content link works and is visible on focus.
- [ ] All interactive elements are real `<a>`/`<button>`/form controls; focus always visible (≥ 3:1 vs adjacent colours).
- [ ] Carousel: operable by keyboard, announces selection (`aria-live`), no keyboard trap, autoplay none.
- [ ] Dialogs (`Options`, lightbox, cheats): focus moves in, trapped, `Esc` closes, focus returns.
- [ ] Contrast: text ≥ 4.5:1 (3:1 for ≥ 24 px / 19 px bold); UI components & focus ≥ 3:1 — in **all three themes**.
- [ ] Target size ≥ 24×24 px (WCAG 2.2) and ≥ 44×44 px on touch.
- [ ] Motion: respects `prefers-reduced-motion`; no flash > 3 Hz; any moving content > 5 s can be paused (boot skip, FX off).
- [ ] Images: alt text for content images, empty alt + `aria-hidden` for decoration; canvases `aria-hidden`.
- [ ] Language: `lang` on `<html>`; language switcher has `hreflang`/`lang` attributes; mixed-language snippets marked.
- [ ] Sound: never autoplays; toggle labelled; state announced.
- [ ] Forms/inputs (search): labelled; results count in `aria-live="polite"`.
- [ ] Text spacing/zoom: usable at 200 % zoom and 320 px width; no horizontal scroll.
- [ ] Screen-reader smoke tests: NVDA + Firefox/Chrome (Windows), VoiceOver + Safari (macOS/iOS), TalkBack (Android) — home, library, game page, Options.

Tools: axe-core (Playwright) over URL × theme × language; Lighthouse a11y ≥ 95; manual keyboard & SR passes recorded in `results/a11y-<date>.md`.

## 4. Performance plan

Budgets in `04-technical-architecture.md §9`. Protocol (TR-I3):

1. Build site (`jekyll build`), serve `_site` with a static server using gzip/brotli if available (GitHub Pages gives gzip).
2. Lighthouse mobile (Moto G Power profile, Slow 4G, 4× CPU) × 3 runs → median, for `/`, `/projects/`, game page, `/console/`.
3. Record: LCP, CLS, INP/TBT, total transfer, number of requests, JS execution time, FX chunk size.
4. **Frame-time**: Chrome Performance profile of hero at 1080p, 10 s; report p50/p95 frame time; verify governor path under 6× CPU throttle.
5. **Memory**: Chrome task manager before/after navigating between 5 pages (no growth > 20 MB → dispose correct).
6. **Texture/GPU**: `renderer.info` (`?debug=fx`) — textures ≤ 12, geometries ≤ 20, draw calls ≤ 30 on hero.
7. Compare against the baseline numbers from `01-audit.md §4`; store in `results/perf-<date>.md`.

Pass gate for cutover: all budgets met on Tier 0/1 path; Tier 2 LCP unchanged vs Tier 1 (±200 ms); no layout shift when FX mounts.

## 5. Visual regression

- Playwright screenshot matrix (pages × viewports × themes × tiers 0/1/2) stored per release under `docs/redesign/screenshots/<version>/` (not in `assets/`).
- WebGL scenes are non-deterministic over time → tests freeze time via `?debug=fx&t=0` (fixed `uTime`) so Tier 2 screenshots are reproducible; tolerance 2 % pixel diff.
- Reviewer (owner or lane lead) signs off on the contact sheet at the end of each wave.

## 6. Defect triage

| Severity | Definition                                                          | Action                                      |
| -------- | ------------------------------------------------------------------- | ------------------------------------------- |
| S0       | Site unusable, content missing, data loss, severe a11y blocker      | Stop merge; fix immediately                 |
| S1       | A tier/theme/language broken, budget exceeded > 25 %, keyboard trap | Fix before cutover                          |
| S2       | Visual glitch, minor a11y, perf within 25 % of budget               | Fix before cutover if cheap, else follow-up |
| S3       | Polish / nice-to-have                                               | Backlog (P2)                                |

Bugs are recorded in a `## Bugs` section at the bottom of the owning workstream file: `- [ ] S1 — description — repro — found by <agent> <date>`.
