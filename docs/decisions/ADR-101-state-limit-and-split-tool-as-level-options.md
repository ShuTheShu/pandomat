# ADR-101: State limit and split tool as level options

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
Two concept items need small level options (PD-034, concept T6 and Q5): a puzzle level „Schaffst du es mit einem Zustand?“ (can you do it with one state?) needs a hard state limit, and the first level that converts action sequences by hand must not offer „In Einzelschritte aufteilen“ (split into single steps, ADR-091).

## Decision
- **`maxStates`** (integer 1–50, build levels): a program with more states can still run, but the level is not completed; the checker reports `TOO_MANY_STATES` (`actual`, `max`) in `openItems`. It is a requirement stated in the task text, never an optional second goal (PD-021).
- **`offerSplit: false`** (build levels): the editor hides „In Einzelschritte aufteilen“ and `splitActions` does nothing. Missing means offered. The one-action rule itself stays `maxActionsPerRule` (ADR-091).
- Both fields belong to the level semantics (revision rule, ADR-055).

## Alternatives
- **A `constraints` object** as sketched in the concept: rejected for consistency with the existing top-level `maxActionsPerRule`.
- **„Fewer states“ as a bonus:** rejected; it would act like a star (PD-021).

## Consequences
- The level editor offers both options next to „Nur eine Aktion pro Regel“.

## Evidence
- `src/state/task-types.test.ts` (the state limit blocks completion, not runs).
- `src/ui/program/TransitionTable.test.tsx` (no split button with `offerSplit: false`).

## History
- 2026-11-26: recorded with PD-034.
