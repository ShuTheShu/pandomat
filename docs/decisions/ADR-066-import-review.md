# ADR-066: Import review – keep existing data by default

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-004, PD-008 and ADR-018)  
**Applies to:** Panda Garden v1

## Context
PD-004 and ADR-018 forbid silently overwriting existing data on import; conflicts must be shown and resolved.

## Decision
- Every level and project in an import gets a status: *new*, *identical*, *different* or *built-in*.
- Conflicts default to „Vorhandenes behalten“ (Keep existing). „Ersetzen“ (Replace) requires an explicit choice and a second confirmation. Built-in levels can only be imported as a copy.
- If a level replaces an existing one with different rules, its revision is raised above the existing one (PD-004, ADR-055).
- Projects follow copied levels: their level ID is rewritten.
- Progress is merged; a completion is never lost.
- Open editors of a replaced project are reloaded so that they do not overwrite the import.

## Alternatives
- **Resolve conflicts automatically by timestamp:** contradicts "never overwrite silently".

## Consequences
An import always goes into the active profile (ADR-042).

## Evidence
`src/state/import-plan.test.ts` (conflicts, backup roundtrip); `e2e/persistence.spec.ts`.

## History
- Split from ADR-032 on 2026-11-26.
- 2026-11-26: status `levelProgram` added. The program of a level is its newest project; a project for a level that already has a program (from another profile or device) is no longer "new" but offers „Vorhandenes behalten“ (default) or „Vorhandenes ersetzen“, which removes the current program first. The same program under another id counts as identical (`src/state/import-plan.test.ts`).
