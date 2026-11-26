# ADR-061: Two validation levels – exchange and stored

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-002, PD-006 and ADR-021)  
**Applies to:** Panda Garden v1

## Context
Work in progress (an automaton with overlaps or missing rules, a custom level with errors) must be storable, but files passed to others must be usable.

## Decision
- **Exchange** (world, level, project, pack): levels must be free of errors, worlds valid. Automata in projects need only a valid structure, because overlaps and missing rules are part of a work in progress.
- **Stored** (IndexedDB, backup): drafts are allowed, i.e. custom levels with level errors; structure and worlds must be correct.
- Levels with errors cannot be exported; the button is disabled and names the reason.

## Alternatives
No alternatives were recorded.

## Consequences
A backup can restore drafts that could not be exported individually.

## Evidence
`src/persistence/import.test.ts`, `src/persistence/database.test.ts`.

## History
- Split from ADR-032 on 2026-11-26.
