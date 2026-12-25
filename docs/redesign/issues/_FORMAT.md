# Issue file format (all `WS-*.md` files follow this)

Each workstream file starts with:

```md
# WS-X — <Workstream name>

> Lane(s): … · Owns: <paths> · Reads: <docs>
> Workstream goal: 2–3 sentences.
> Shared rules for this workstream (if any).

## Issues
```

Each issue is a level-3 heading and uses this exact skeleton (the metadata line is parsed by tooling — **copy ID/title/P/Size/Wave/Depends exactly from `../06-backlog.md`**):

```md
### TR-X1 — Title

- **Priority:** P0 | **Size:** M | **Wave:** 1 | **Lane:** L2 | **Depends:** TR-A1, TR-A2 | **Closes:** F-12, F-13
- **Status:** todo <!-- agents update: todo | wip | review | done | blocked -->

**Goal.** One or two sentences: the user-visible or developer-visible outcome.

**Context.** Why this exists; link the relevant doc sections (`../03-art-direction.md §3`, etc.). Max 5 lines.

**Do.**

1. Concrete, ordered steps. Name files, APIs, class names, data keys exactly as in `../04-technical-architecture.md`.
2. …

**Files (owns).** `path/one`, `path/two` (create/modify). List anything read-only separately as _Reads_.

**Acceptance.**

- [ ] Verifiable, binary criteria (include the tier/fallback behaviour and a11y where relevant).
- [ ] …

**Fallback / a11y notes.** What happens with no JS / no WebGL / reduced motion / screen reader (omit only if truly N/A).

**Out of scope.** What _not_ to do (prevents sprawl and conflicts).

**Handoff.** What the next issue/lane needs from this one (APIs, file names, screenshots to attach).
```

Rules for **all** agents are in `../07-agent-playbook.md` (definition of done, branch/commit conventions, handoff note template, how to report blockers).
