# ADR-084: Resetting the learning path

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-025)  
**Applies to:** Panda Garden v1

## Context
The project owner wants to be able to reset the learning path. Until then progress was never deleted.

## Decision
`resetLearningPath()` works in the active profile (ADR-042):
- removes all level projects, i.e. the programs in the levels (via the existing synchronization, including versions);
- empties the progress: new action `progress.reset()`; the synchronization now deletes removed entries with `repository.deleteProgress`;
- discards all level sessions;
- resets „Einführung gesehen“ (Introduction seen, ADR-059); since ADR-044 also the flags `program-help-seen` and `acceptor-help-seen` (ADR-047), and since ADR-046 the introduction pages are shown first again.

Sandbox projects, custom levels and reference solutions stay. The UI asks for confirmation first and recommends a backup.

## Alternatives
- **Reset the progress of single levels:** not asked for here and postponed; later implemented as „Level neu beginnen“ (Restart level, ADR-043).

## Consequences
`Repository` has `deleteProgress`.

## Evidence
- `src/state/profiles.test.ts`: resetting deletes progress in the database and keeps sandbox projects.
- E2E `e2e/profiles.spec.ts`: „Lernpfad zurücksetzen“ (Reset learning path), also after a reload.
- `src/state/lessons.test.ts`: both resets show the introduction first again.

## History
- Split from ADR-042 on 2026-11-26.
