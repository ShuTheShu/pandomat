# ADR-031: Learning progress – when a level is in progress and when it is completed

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-004 and ADR-018, not proof of implementation)  
**Applies to:** Pandomat v1

## Context
PD-004 and ADR-018 define the progress statuses `notStarted`, `inProgress` and `completed` per level ID and revision, but not which events set them.

## Decision
- Status per level ID and revision: `notStarted`, `inProgress`, `completed`.
- `inProgress` is set by the first program change, the first simulation run or „Alle Gärten testen“ (Test all gardens).
- `completed` is set only when all required worlds have passed with the same program – via „Alle Gärten testen“ or, since ADR-034, by passing all required worlds one after another.
- A later failed attempt never downgrades a completion (PROG-07).
- A completion always applies to exactly one revision (PD-004). For older completions the level list shows „Neue Version verfügbar“ (New version available); when a revision increases is decided in ADR-055.

## Alternatives
No alternatives were recorded for this part (a manual "completed" mark is not required in the MVP, PD-004).

## Consequences
Progress is stored per profile in IndexedDB (ADR-032, ADR-042); only „Level neu beginnen“ (Restart level, ADR-043) and „Lernpfad zurücksetzen“ (Reset learning path, ADR-084) remove it.

## Evidence
- Unit: `src/core/level-commands.test.ts`, `src/state/levels.test.ts` (PROG-01..04, PROG-07, EDIT-02, EDIT-03, REF-05, revision rule, fixed step limit, hints, direct control, introduction, routes).
- E2E: `e2e/levels.spec.ts` and `e2e/program.spec.ts` (direct control in the sandbox) in all six Playwright projects, with axe and overflow checks.

## History
- Recorded 2026-11-25 as "Learn mode, progress and level editor in M5", which bundled several decisions. Its storage-until-M6 part was superseded by ADR-032 and its learn flow by ADR-034.
- Split on 2026-11-26: built-in levels as module `content` → ADR-054; revision rule → ADR-055; binding of test results → ADR-056; reference solutions of custom levels → ADR-057; direct control → ADR-058; the guided introduction → ADR-059; learn-mode layout and level-editor details → `ui-and-interactions.md`.
- Storage until M6 (superseded by ADR-032): progress, custom levels and reference solutions lived only in memory until M6, and the UI said so explicitly instead of pretending durability. Storing progress in IndexedDB already in M5 was rejected as scope creep, because migrations, backup and conflict handling belong to M6.
- 2026-11-28: amended by ADR-116 (the other test worlds are checked once the chosen one passed; no „Alle Gärten testen“ button).
