# ADR-100: Task type separate from the level mode; optional fields in schema v1

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
Levels say with `mode` what kind of automaton and world they use (`program`, `direct`, `acceptor`). The new task types (PD-034) say what the learner does. A prediction can be about a Mealy program or an acceptor, so the two axes are independent. Version 1.0.0 is not published yet.

## Decision
- **`mode` stays** the kind of automaton and world. A new optional `task` says what the learner does: missing means build (today), `predict` (ADR-098) or `distinguish` (ADR-099). `taskType(level)` reads it like `levelMode`.
- Fix, complete and continue are **build** levels with a start program (ADR-096, ADR-097): their check is the normal level check plus requirements.
- **Format option S1:** the new fields are optional in schema version 1: `start`, `locks`, `maxStates`, `offerSplit`, `task` in `level-v1`; `start` and `answers` in `project-v1`. Defaults are omitted, so every existing level and project keeps its canonical form and hash (ADR-020). Release candidates before this change reject such files with `SCHEMA_VIOLATION`, which is a clear failure.
- `validateLevel` checks the combination (`TASK_SPEC_MISMATCH`, `START_KIND_MISMATCH`, `QUESTION_TARGET_MISSING`, `LOCK_TARGET_MISSING`); a start program, locks and the state limit only exist in build levels, a distinguish task only in acceptor levels.
- **Checker entry points:** `checkLevel(level, automaton, { start })` for build levels, `checkPrediction(level, answers)` and `checkDistinguish(level, answer)` for the others. The level session uses exactly these for completion.
- Changing the task type, start program, locks, questions or constraints of an own level creates a new revision (ADR-055).

## Alternatives
- **One new `mode` per task type:** rejected; it would multiply the branches in `checkLevel`, the editor and the UI and mix two independent axes.
- **Schema version 2 with a migration (S2):** not needed before 1.0.0; it stays the path for changes after publication (ADR-012, ADR-021).

## Consequences
- The Python bundle check validates the new fields independently (`tools/validate_bundle.py`).
- The level editor offers „Art der Aufgabe“ (kind of task) next to „Lösungsweg“ (way to solve, the mode).

## Evidence
- `src/simulation/prediction.test.ts`, `src/core/level.test.ts` (validation of the combinations).
- `src/persistence/*.test.ts` (round trips), `tests/golden/reference-levels.test.ts`, `python tools/validate_bundle.py`.

## History
- 2026-11-26: recorded with PD-034.
