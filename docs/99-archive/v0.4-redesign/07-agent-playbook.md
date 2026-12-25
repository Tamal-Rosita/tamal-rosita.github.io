# 07 — Agent Playbook

> Read this before touching anything. It applies to every agent, whichever provider/model runs it.

## 1. Ground rules

1. **Read in this order (≈ 15 min):** `README.md` → `04-technical-architecture.md` (contracts) → `03-art-direction.md` → your workstream file in `issues/` → the issue you claim.
2. **Claim before working:** set the issue `Status: wip` (in both `06-backlog.md` table and the issue block) in a tiny commit/PR first. Don't take an issue whose dependencies aren't `done`/`review` unless the issue says "soft".
3. **Stay in your lane.** Edit only files you own (`06-backlog.md §5`). Need something elsewhere? Add a **Handoff request** under your issue (template below) and continue with a stub/mock.
4. **Contracts are frozen after Wave 1.** Do not rename tokens, attributes, storage keys, events, hooks, or APIs. Extending (adding a new token/event) is allowed _if_ you document it in `04-…` and `10-decisions.md` in the same PR.
5. **DOM-first, effects second.** Everything must work at Tier 0 (no JS, no WebGL) before you add enhancement. Test with `?fx=0`, then 1, then 2.
6. **No new runtime dependencies, CDNs or fonts.** Dev-only tools go in `tools/` (never deployed). Any third-party asset → `assets/CREDITS.md` with licence.
7. **No hard-coded copy.** All user-visible strings → `_data/i18n/{en,es}.yml` in your namespace, **both languages** (ES can be a first draft; H1 polishes).
8. **No secrets, no tracking additions, no external requests on first paint.**
9. **Never commit** masters/large binaries (`.kra`, `.psd`, `.aseprite`, videos > 1 MB, images > 250 KB) outside `_source/`.
10. **Respect the owner's art.** Do not restyle, recolour or pixelate the painted mascot or the owner's covers. AI-generated art is _proposal-only_ until approved (see `03 §9`, D-02).

## 2. Workflow

```
branch:  tr/<ID>-<slug>              (from redesign)         e.g. tr/TR-A2-css-architecture
commits: <ID>: <imperative summary>                           e.g. "TR-A2: add tokens.css and theme layers"
PR:      into redesign, title "<ID> — <title>", body = checklist below
merge:   ff-only if single commit on branch (keeps linear history); squash/--no-ff for multi-commit lane merges; update Status → done in both places
```

> **Branch note (D-01):** Because the integration branch is named `redesign`, Git cannot create `redesign/*` sub-branches (`refs/heads/redesign` is a file). Always branch per-issue work as `tr/<ID>-<slug>`.

Local preview: `BUNDLE_PATH=vendor/bundle bundle exec jekyll serve --livereload` → http://localhost:4000 (one-shot build: `BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site`; or `docker compose up` via Docker). Test hooks: `?fx=0|1|2|3`, `?theme=`, `?motion=reduced`, `?debug=fx`, `?boot=1`.

### PR checklist (paste into PR body)

```md
- [ ] Acceptance criteria of the issue all ticked (with evidence: screenshot / command output)
- [ ] Works at Tier 0 (?fx=0, JS disabled) · Tier 1 (?fx=1) · Tier 2 if applicable
- [ ] Themes checked: night · dmg · day
- [ ] EN and ES both render; no missing i18n keys (`npm run check:i18n` once TR-I1 lands)
- [ ] Keyboard-only pass: focus visible, no traps, Esc closes dialogs
- [ ] `prefers-reduced-motion` and `forced-colors` checked
- [ ] No console errors/warnings; no 404s in Network tab
- [ ] Size budgets respected (`04 §9`); no file > 250 KB added
- [ ] No files edited outside my ownership (or handoff requests filed)
- [ ] Docs updated: issue block, `09-maintenance.md` if a maintainer needs to know something
- [ ] Credits added to `assets/CREDITS.md` if third-party
```

## 3. Definition of Done (per issue)

An issue is **done** when: acceptance boxes are ticked **and** evidenced; PR merged to `redesign`; the fallback tiers behave as specified; docs updated; a **handoff note** is posted (below); and the Status is `done` in both places.

## 4. Handoff note (append to the issue block when moving to `review`/`done`)

```md
**Handoff note — <ID> — <agent/provider> — <date>**

- What changed: (files, 3–6 bullets)
- Public API / hooks added or used: (names)
- How to verify: (URLs, params, commands)
- Screenshots: (paths in docs/redesign/screenshots/<ID>/…)
- Known gaps / follow-ups: (each with a proposed issue ID if new)
- Decisions made: (link to 10-decisions.md entry if any)
```

## 5. Handoff request (when you need another lane)

```md
**Handoff request — from <ID> to <lane/issue> — <date>**

- Need: (exact file/API/asset)
- Why: (what is blocked)
- Interim stub: (what I used meanwhile and where, so it can be replaced)
```

## 6. Blockers & escalation

- Blocked by an owner decision → mark `blocked`, add to `10-decisions.md` "Open questions" with the **default** you will proceed with (so work can continue), and continue on the default.
- Blocked by missing network/permissions → document the exact command that needs elevation; don't work around sandbox/permission boundaries.
- Found a defect in someone else's merged work → file a bug block at the bottom of their workstream file ("Bugs" section) rather than silently patching.
- Unsure about brand/art taste → choose the simpler, more restrained option; note it for owner review. **Do not ask the owner about trivia**; batch questions into the weekly review list.

## 7. Quality bars worth memorising

| Topic     | Bar                                                                                                            |
| --------- | -------------------------------------------------------------------------------------------------------------- |
| Fallbacks | Every effect has a defined lower-tier equivalent; the lowest tier is full content.                             |
| Motion    | Anything that moves has a reduced-motion equivalent (static or ≤ 100 ms fade). Nothing flashes > 3 Hz.         |
| Text      | Body copy never in a pixel font; ≥ 16 px; contrast ≥ 4.5:1; max line length 65ch.                              |
| Pixels    | Integer scaling only; `image-rendering: pixelated` only on `.tr-pixel`.                                        |
| Weight    | First load ≤ 250 KB (Tier 0/1); FX chunk ≤ 200 KB gz and lazy.                                                 |
| Layout    | No horizontal scroll at 320 px; no layout shift (CLS ≤ 0.05); tap targets ≥ 44 px on touch.                    |
| Code      | Vanilla ES modules, no globals, no frameworks, no `innerHTML` with unsanitised data, try/catch around storage. |
| Docs      | If a maintainer would wonder "why?", write it down in the issue block or `09-maintenance.md`.                  |

## 8. Using multiple providers/agents effectively

- **Shape work by lane, not by file.** One lane = one agent at a time. Different providers can own different lanes.
- **Strongest agents on the critical path** (A1 → A2 → A5 → D1 → D4 → C3 → C8 → I2 → I7).
- **Visual work needs visual feedback.** Agents in L4/L5/L6 must run the site and look at screenshots (headless Playwright screenshot is fine) — not just write CSS blind.
- **Image generation agents (L6)**: use the _generation briefs_ in `issues/WS-F-art-assets.md`; always post a **contact sheet** (all candidates in one PNG) for owner approval; never overwrite approved assets.
- **Rebase often** on `redesign`; resolve conflicts in _your_ files only; if conflict is in someone else's file, stop and file a handoff request.
- **Parallel safety checks:** shared files (`_data/i18n/*.yml`, `_data/assets.yml`) are append-only within your namespace/section.
- **Review loop:** each wave ends with L8 smoke-test + owner screenshot review (≤ 15 min). Fix list becomes a "Bugs" section in the relevant workstream file.

## 9. Kickoff prompt template (paste to a fresh agent)

```text
You are agent <NAME> on the Tamal Rosita website redesign, lane <L#>.
Repository: /home/dorito/Developer/web/tamal-rosita.github.io (branch redesign; branch issues as tr/<ID>-<slug>).
Read, in order: docs/redesign/README.md, 07-agent-playbook.md, 04-technical-architecture.md,
03-art-direction.md, docs/redesign/issues/WS-<X>-*.md.
Your issues, in order: <IDs>. Claim one, implement it to its acceptance criteria, verify at
Tier 0/1/2 and in night/dmg/day themes, EN and ES, then post the handoff note and move to the next.
Follow the playbook strictly: stay in your file-ownership area, do not change contracts,
no new runtime dependencies, no hard-coded copy, respect the owner's art.
Report back with: issues completed, handoff notes, screenshots, blockers.
```

## 10. Running in Antigravity IDE on Artix Linux (runit) + Docker

### 10.1 One-time host setup (Artix Linux / runit + Native Ruby 3.4 or Docker)

`ruby` (`3.4.13`) and `ruby-bundler` are installed natively on the host with `github-pages` gems vendored in `vendor/bundle/` (`gem "erb"` is included in `Gemfile` for Ruby 3.4 compatibility). Host CLI tools already available natively: `node` v20.19.6, `npm`, `python3`, `git`, `magick` (WebP + AVIF), `ffmpeg` (`libvpx`, `libx264`, `libaom-av1`), `avifenc`, `woff2_compress`.

**Option A — Native Jekyll (active host workflow):**

```bash
BUNDLE_PATH=vendor/bundle bundle install
BUNDLE_PATH=vendor/bundle bundle exec jekyll build --destination /tmp/_site
BUNDLE_PATH=vendor/bundle bundle exec jekyll serve --livereload   # http://localhost:4000
```

**Option B — Docker workflow (if using containers):**

1. Verify and start the Docker daemon under `runit` (Artix service name is **`docker`**, not `dockerd`):
   ```bash
   sudo sv status docker
   # If not enabled/running yet:
   sudo ln -s /etc/runit/sv/docker /run/runit/service/
   sudo sv up docker
   ```
2. Verify your user can talk to `/var/run/docker.sock` without `sudo`:
   ```bash
   groups | grep -w docker || echo "Run: sudo usermod -aG docker $USER && re-login"
   ```
3. Verify live preview and one-shot Jekyll build:
   ```bash
   docker compose up -d                 # http://localhost:4000
   docker compose run --rm jekyll bundle exec jekyll build --destination /tmp/_site
   ```

### 10.2 Mode A (Recommended): Parallel orchestration inside Antigravity (`run_workflow` / parallel subagents)

Run wave-by-wave from `redesign` using isolated `workspace="share"` subagents (or a `run_workflow` script that calls `parallel(...)` per wave):

- **Wave 1 (Foundation — sequential `TR-A1`, then 3–4 parallel lanes):**
  1. Run **`TR-A1`** first on `redesign` (cleans raw masters, sets `_config.yml`, scaffolds `tools/`).
  2. Fan out **in parallel** (`workspace="share"`):
     - **L1:** `TR-A2 → TR-A3 → TR-A7`
     - **L2:** `TR-A4 → TR-A5` (wait for `A2`/`A3` before final `A5` merge)
     - **L3:** `TR-H2 → TR-D1`
     - **L6:** `TR-F1 → TR-F2 → TR-F6`
  3. Merge each lane back into `redesign` in order (`L1 → L2 → L6 → L3`), verify Jekyll build via Docker, and freeze Wave 1 contracts.
- **Wave 2 (Build-out — up to 7–8 parallel lanes):**
  Fan out `L1`, `L2`, `L3`, `L4`, `L5`, `L6`, `L7`, and `L8` (`TR-I1` test harness) in parallel `workspace="share"` branches. Because file ownership (`06-backlog.md §5`) is disjoint across lanes, merges into `redesign` stay conflict-free (only append-only `_data/assets.yml` and namespaced `_data/i18n/*.yml` need trivial merges).
- **Wave 3 (Integrate, QA & Cutover):**
  Merge Wave 2 lanes → run integration tasks (`TR-C8`, `TR-D6`, `TR-E8..E10`, `TR-I6`) → run `L8` full QA (`TR-I2 → TR-I3 → TR-I4 → TR-I5 → TR-I7`) → PR `redesign` → `main` + tag `v0.4.0`.

### 10.3 Mode B: Multi-provider / separate Antigravity windows with Git worktrees

If you prefer running different model providers side by side in separate Antigravity windows:

```bash
# From repo root on branch redesign:
git worktree add ../tamal-L1 -b tr/lane-L1 redesign
git worktree add ../tamal-L2 -b tr/lane-L2 redesign
git worktree add ../tamal-L3 -b tr/lane-L3 redesign
git worktree add ../tamal-L4 -b tr/lane-L4 redesign
git worktree add ../tamal-L5 -b tr/lane-L5 redesign
git worktree add ../tamal-L6 -b tr/lane-L6 redesign
```

Open each `../tamal-L*` folder in its own window, paste the §9 kickoff prompt for that lane, and preview on non-colliding ports if running Docker simultaneously (`docker compose run --rm -p 4001:4000 jekyll ...`). Merge each `tr/lane-*` back into `redesign` at the end of the wave, then clean up with `git worktree remove`.

### 10.4 Fallback sequential priority order (single-agent / token-conserving)

If running sequentially instead of in parallel, execute **P0** issues in this exact dependency-safe order:

`TR-A1 → TR-A2 → TR-A3 → TR-A4 → TR-A5 → TR-A7 → TR-H2 → TR-F1 → TR-F2 → TR-F6 → TR-D1 → TR-D4 → TR-B1 → TR-B2 → TR-B5 → TR-B6 → TR-A6 → TR-F3 → TR-F4 → TR-F5 → TR-F9 → TR-C2 → TR-C3 → TR-C4 → TR-C5 → TR-G4 → TR-D2 → TR-D3 → TR-H1 → TR-H3 → TR-H4 → TR-E1 → TR-E2 → TR-E3 → TR-E4 → TR-E7 → TR-E11 → TR-C8 → TR-I1 → TR-I6 → TR-I2 → TR-I3 → TR-I5 → TR-I7`

Add **P1/P2** polish (`TR-A8`, `TR-B3`, `TR-B4`, `TR-C1`, `TR-C6`, `TR-C7`, `TR-D5`, `TR-D6`, `TR-E5`, `TR-E6`, `TR-E8..E10`, `TR-F7`, `TR-F8`, `TR-G1..G3`, `TR-G5..G6`, `TR-H5`, `TR-I4`) during Wave 2/3 as capacity allows.
