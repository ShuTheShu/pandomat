# ADR-057: Reference solutions of custom levels are kept beside the level

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-003 and ADR-017)  
**Applies to:** Panda Garden v1

## Context
PD-003 makes a reference solution optional for custom levels; without it the editor shows „Lösbarkeit nicht bestätigt“ (Solvability not confirmed). Where such a solution lives and when it counts was open.

## Decision
- A reference solution is kept *outside* the level file, beside the level (PD-003, ADR-017).
- „Lösbarkeit bestätigt“ (Solvability confirmed) is recomputed and applies only while the solution passes all required worlds of the current revision. If it is missing or fails, the editor shows „Lösbarkeit nicht bestätigt“ (REF-05).
- A solution can be adopted only after it has passed all required worlds in learn mode.
- Backups carry reference solutions in the optional field `referenceSolutions` (`{levelId, automaton}`) of `backup-v1`. Without it a restore would lose the confirmed solvability of custom levels. The change is additive; there were no backups before M6, so `schemaVersion` stays 1.
- Custom direct-control levels adopt the steered action sequence as their reference (ADR-072).

## Alternatives
- Reference solution inside the level file: contradicts PD-003; learners would receive the solution with the level.

## Consequences
- IndexedDB store `references` (ADR-032).
- Solvability is cached via the hashes of ADR-056.

## Evidence
`src/state/levels.test.ts` (REF-05), `import-plan.test.ts` (backup roundtrip).

## History
- Custom-level part of ADR-031 and backup field from ADR-032 (both 2026-11-25). Merged into this record on 2026-11-26.
