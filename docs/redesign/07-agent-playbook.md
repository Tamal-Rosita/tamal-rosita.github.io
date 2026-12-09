# 07 — Agent Playbook

> Read this before touching anything. It applies to every agent, whichever provider/model runs it.

## 1. Ground rules

1. **Read in this order (≈ 15 min):** `README.md` → `04-technical-architecture.md` (contracts) → `03-art-direction.md` → your workstream file in `issues/` → the issue you claim.
2. **Claim before working:** set the issue `Status: wip` (in both `06-backlog.md` table and the issue block) in a tiny commit/PR first. Don't take an issue whose dependencies aren't `done`/`review` unless the issue says "soft".
3. **Stay in your lane.** Edit only files you own (`06-backlog.md §5`). Need something elsewhere? Add a **Handoff request** under your issue (template below) and continue with a stub/mock.
4. **Contracts are frozen after Wave 1.** Do not rename tokens, attributes, storage keys, events, hooks, or APIs. Extending (adding a new token/event) is allowed *if* you document it in `04-…` and `10-decisions.md` in the same PR.
5. **DOM-first, effects second.** Everything must work at Tier 0 (no JS, no WebGL) before you add enhancement. Test with `?fx=0`, then 1, then 2.
6. **No new runtime dependencies, CDNs or fonts.** Dev-only tools go in `tools/` (never deployed). Any third-party asset → `assets/CREDITS.md` with licence.
7. **No hard-coded copy.** All user-visible strings → `_data/i18n/{en,es}.yml` in your namespace, **both languages** (ES can be a first draft; H1 polishes).
8. **No secrets, no tracking additions, no external requests on first paint.**
9. **Never commit** masters/large binaries (`.kra`, `.psd`, `.aseprite`, videos > 1 MB, images > 250 KB) outside `_source/`.
10. **Respect the owner's art.** Do not restyle, recolour or pixelate the painted mascot or the owner's covers. AI-generated art is *proposal-only* until approved (see `03 §9`, D-02).

## 2. Workflow

```
branch:  redesign/<ID>-<slug>        (from redesign/main)    e.g. redesign/TR-A2-css-architecture
commits: <ID>: <imperative summary>                           e.g. "TR-A2: add tokens.css and theme layers"
PR:      into redesign/main, title "<ID> — <title>", body = checklist below
merge:   squash; the issue's Status → done; 06 table row → done
```

Local preview: `docker compose up` → http://localhost:4000 (or `bundle exec jekyll serve --livereload` if Ruby is installed). Test hooks: `?fx=0|1|2|3`, `?theme=`, `?motion=reduced`, `?debug=fx`, `?boot=1`.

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

An issue is **done** when: acceptance boxes are ticked **and** evidenced; PR merged to `redesign/main`; the fallback tiers behave as specified; docs updated; a **handoff note** is posted (below); and the Status is `done` in both places.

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

| Topic | Bar |
|---|---|
| Fallbacks | Every effect has a defined lower-tier equivalent; the lowest tier is full content. |
| Motion | Anything that moves has a reduced-motion equivalent (static or ≤ 100 ms fade). Nothing flashes > 3 Hz. |
| Text | Body copy never in a pixel font; ≥ 16 px; contrast ≥ 4.5:1; max line length 65ch. |
| Pixels | Integer scaling only; `image-rendering: pixelated` only on `.tr-pixel`. |
| Weight | First load ≤ 250 KB (Tier 0/1); FX chunk ≤ 200 KB gz and lazy. |
| Layout | No horizontal scroll at 320 px; no layout shift (CLS ≤ 0.05); tap targets ≥ 44 px on touch. |
| Code | Vanilla ES modules, no globals, no frameworks, no `innerHTML` with unsanitised data, try/catch around storage. |
| Docs | If a maintainer would wonder "why?", write it down in the issue block or `09-maintenance.md`. |

## 8. Using multiple providers/agents effectively

- **Shape work by lane, not by file.** One lane = one agent at a time. Different providers can own different lanes.
- **Strongest agents on the critical path** (A1 → A2 → A5 → D1 → D4 → C3 → C8 → I2 → I7).
- **Visual work needs visual feedback.** Agents in L4/L5/L6 must run the site and look at screenshots (headless Playwright screenshot is fine) — not just write CSS blind.
- **Image generation agents (L6)**: use the *generation briefs* in `issues/WS-F-art-assets.md`; always post a **contact sheet** (all candidates in one PNG) for owner approval; never overwrite approved assets.
- **Rebase often** on `redesign/main`; resolve conflicts in *your* files only; if conflict is in someone else's file, stop and file a handoff request.
- **Parallel safety checks:** shared files (`_data/i18n/*.yml`, `_data/assets.yml`) are append-only within your namespace/section.
- **Review loop:** each wave ends with L8 smoke-test + owner screenshot review (≤ 15 min). Fix list becomes a "Bugs" section in the relevant workstream file.

## 9. Kickoff prompt template (paste to a fresh agent)

```text
You are agent <NAME> on the Tamal Rosita website redesign, lane <L#>.
Repository: /home/dorito/Developer/web/tamal-rosita.github.io (branch redesign/main).
Read, in order: docs/redesign/README.md, 07-agent-playbook.md, 04-technical-architecture.md,
03-art-direction.md, docs/redesign/issues/WS-<X>-*.md.
Your issues, in order: <IDs>. Claim one, implement it to its acceptance criteria, verify at
Tier 0/1/2 and in night/dmg/day themes, EN and ES, then post the handoff note and move to the next.
Follow the playbook strictly: stay in your file-ownership area, do not change contracts,
no new runtime dependencies, no hard-coded copy, respect the owner's art.
Report back with: issues completed, handoff notes, screenshots, blockers.
```
