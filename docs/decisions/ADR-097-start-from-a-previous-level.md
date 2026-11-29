# ADR-097: Start from the program of a previous level

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent)  
**Applies to:** Pandomat v1

## Context
„Baue weiter“ (build on it) levels continue the learner's own program of a didactic predecessor (PD-034; backlog item „mehrstufige Aufgaben“). The learner may not have solved the predecessor, may have changed it since, or may skip around the path (PD-008: every level is open). The check must stay a pure function of its inputs.

## Decision
- `start.purpose: 'continue'` with `start.fromLevel` (a level id other than the level's own) and `start.automaton`, the example program used as the fallback. Built-in levels use the predecessor's reference as the example program.
- **Resolution in the state layer** (`createWorkspace`, `resolveStart`), when a level session is created:
  1. a start snapshot saved in the level project (`project.start`) wins;
  2. otherwise the learner's program of `fromLevel` is taken if it is of the same kind and passes that level's check today (`checkLevel`, including its own locks); the snapshot is saved at once as `start` and as the program of the new level project;
  3. otherwise the example program is used, without saving anything.
- The source (`previous` or `example`) is derived: a saved snapshot equal to the example (semantic key, ADR-020) counts as `example`, unless it also equals the learner's program of the previous level (then `previous`, as on the first visit; corrected 2026-11-29). The UI says „Übernommen aus ‹…›“ (taken over from …) or that the program of the previous level is missing and the example program is used.
- **The check** is `checkLevel(level, automaton, { start })` with the session's snapshot; locks and „geändert“ badges compare against it. It does not read the progress or projects of other levels.
- **Escape hatch** „Mit dem Beispielprogramm neu beginnen“ (`Workspace.restartWithExample`): removes the level project and starts again from the example program, saving it as the snapshot. A learner program that passes the predecessor's example worlds may still be hard to extend under locks; this button always leads to a solvable start.
- `fromLevel` is different from `sourceLevel` (the origin of a copied level, PD-002).
- **Project format:** optional `start` (an automaton) in `project-v1` (ADR-100).

## Alternatives
- **Resolve on every opening:** rejected; the start would change whenever the predecessor's program changes, and locks would compare against a moving target.
- **Reference the predecessor's project by id:** rejected; projects can be deleted, renamed or replaced by an import.
- **Require completion of the predecessor:** rejected; PD-008 keeps every level open.

## Consequences
- „Level neu beginnen“ and „Nochmal allein versuchen“ remove the snapshot; the next opening resolves again.
- Backups and exports carry the snapshot with the level project.

## Evidence
- `src/state/task-types.test.ts` (takeover of a passing program with stored snapshot; fallback for a failing program; restart with the example program).
- `e2e/task-types.spec.ts` (a continue level without a predecessor program, restart with the example program; the takeover itself is covered by the state test above).

## History
- 2026-11-26: recorded with PD-034.
- 2026-11-29 (quality round, defect fix): a taken-over program that is semantically the example said „Übernommen aus …“ on the first visit and „Dein Programm aus … fehlt noch“ after a reload; the derivation now gives `previous` on every visit (`src/state/task-types.test.ts`).
