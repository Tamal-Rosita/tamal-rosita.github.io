# Pre-Redesign `main` Lighthouse Mobile Baseline

Captured for `TR-I1` (`WS-I-quality-release.md` item 5) to establish a pre-redesign comparison baseline for Wave 3 (`TR-I3`) and post-launch review (`TR-I8`).

- **Branch / Commit:** `main` (`cc85cd5`)
- **Date:** 2026-12-13
- **Runner:** `node tools/test-lh.mjs --dir /tmp/tr-main-site --runs 1 --form-factor mobile` (`lighthouse@12.8.2`, Playwright Chromium v1259, Moto G Power emulation, 4× CPU slowdown, Slow 4G throttling, local gzip-capable `tools/serve-site.mjs`, offline sandbox)

## Mobile Results (`main` @ `cc85cd5`)

| Route             | Perf | A11y | LCP (ms) |    CLS |               First-Load Transfer | 3rd-Party Reqs |
| ----------------- | ---: | ---: | -------: | -----: | --------------------------------: | -------------: |
| `/`               |   75 |  100 |   15,662 | 0.0000 |          2,802,468 B (2,736.8 KB) |              2 |
| `/projects/`      |  100 |  100 |    1,392 | 0.0000 |          1,574,634 B (1,537.7 KB) |              2 |
| `/projects/naia/` |   80 |   98 |    5,252 | 0.0000 |              804,894 B (786.0 KB) |              2 |
| `/about`          |   80 |  100 |    5,252 | 0.0000 |              804,687 B (785.8 KB) |              2 |
| `/console/`       |    — |    — |        — |      — | _(route did not exist on `main`)_ |              — |

## Key Takeaways vs. Wave 2 `redesign` Snapshot

- First-load transfer dropped sharply across every existing route (`/` `2.80 MB` → `~362 KB`, `/projects/` `1.57 MB` → `~281 KB`, `/projects/naia/` `805 KB` → `~230 KB`, `/about` `805 KB` → `~173 KB` before external analytics).
- Mobile LCP on `/` improved from `15.7 s` (unoptimized background/cover media) to `~3.0 s` (further Wave 3 tuning tracked in `TR-I3`).
- Accessibility on `/projects/naia/` improved from `98` to `100` (all audited routes score `100` on `redesign`).
- Third-party requests dropped from `2` (Google Fonts + Google Analytics) to `1` (eager `gtag.js`, to be gated in Wave 3 `TR-I6`).
