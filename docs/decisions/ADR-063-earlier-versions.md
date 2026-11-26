# ADR-063: Last five versions of projects and custom levels

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-011 and `security-and-recovery.md`)  
**Applies to:** Panda Garden v1

## Context
Autosave (ADR-062) overwrites the current state. Learners and authors need a way back to an earlier state without a manual backup.

## Decision
- For projects and custom levels the last 5 versions are kept.
- A new version is created on save when the last one is at least 2 minutes old, so versions are not just seconds apart.
- Restoring replaces the current state after confirmation.
- For custom levels a restore keeps the current revision number; the revision rule of ADR-055 then applies.

## Alternatives
No alternatives were recorded.

## Consequences
IndexedDB store `versions` (ADR-032). „Level neu beginnen“ (Restart level), „Nochmal allein versuchen“ (Try again alone) and „Lernpfad zurücksetzen“ (Reset learning path) also remove the versions of the affected level projects.

## Evidence
`src/persistence/database.test.ts` (versions).

## History
- Split from ADR-032 on 2026-11-26.
