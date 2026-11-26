# ADR-032: IndexedDB database layout and projects

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-004, PD-008, ADR-011, ADR-012, ADR-018 and `security-and-recovery.md`, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
M6 turns the in-memory state of M5 (ADR-031) into a durable, offline-capable application. ADR-011 and ADR-018 fix IndexedDB, but not how the database is divided and what a project is.

## Decision
- **Database `panda-garden`, version 1** (since ADR-042 one database per profile):
  - stores `projects`, `levels` (custom levels), `references`, `progress` (key `[levelId, levelRevision]`), `versions`, `quarantine` and `meta`;
  - every document is written in its own transaction;
  - the first later database version must create an internal backup before migrating. Version 1 has nothing to back up.
- **Projects:**
  - sandbox projects (world, automaton, graph layout) and level projects (program for a level, bound to `{id, revision}`), with IDs `project-<UUID>`;
  - a project is created only with the first change;
  - the active sandbox project is stored in `meta`;
  - deleting a project never deletes learning progress.
- **Module boundaries:** the UI reaches `persistence` and `platform` only via `state/files.ts` (ADR-019). `platform/files.ts` saves on the web via blob and download link; the Android path via the share sheet follows with M8 (ADR-025).

## Alternatives
No alternatives were recorded for the database layout itself.

## Consequences
- `fake-indexeddb` (Apache-2.0, test only) for unit tests of the database.
- Two tabs write independently; per document the last save wins. There is no cross-tab synchronization in v1.

## Evidence
- Unit: `src/persistence/database.test.ts` (versions, quarantine, read-only, unavailable), `src/state/persistence.test.ts` (autosave, restart, projects).
- E2E: `e2e/persistence.spec.ts` (PROG-05, PROG-06, EDIT-05, broken files) in all six Playwright projects.

## History
- Recorded 2026-11-25 as "Storage, exchange and recovery", which bundled several decisions.
- Split on 2026-11-26: import check order → ADR-060; two validation levels → ADR-061; autosave → ADR-062; earlier versions → ADR-063; quarantine → ADR-064; storage modes → ADR-065; import review → ADR-066; binding of test results → ADR-056; backup field `referenceSolutions` → ADR-057; revision on restore and import → ADR-055.
