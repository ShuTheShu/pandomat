# ADR-056: Test results are bound to the automaton's semantic form and the level revision

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-004, PD-006 and ADR-020)  
**Applies to:** Pandomat v1

## Context
Results of „Alle Gärten testen“ (Test all gardens) and of single-world tests may only count while they describe the current program and the current level.

## Decision
- Results apply only while program and level revision are unchanged. Otherwise they appear as stale: „teste erneut“ (test again).
- The binding uses the semantic canonical form of the automaton (`automatonHash`, ADR-020) and the level revision. Renaming states and moving nodes therefore do not invalidate results.
- Solvability ("solvability confirmed", ADR-057) is cached per level and reference solution.

## Alternatives
- Hash over raw files (ADR-020): depends on formatting and order.

## Consequences
ADR-031 noted that rechecking solvability on every display can become noticeable with very large step limits; with the hashes of M6 the result is cached.

## Evidence
ADR-020 property tests (renaming a state does not change `automatonHash`, changing a condition does); learn-mode and persistence unit tests in `src/state/levels.test.ts` and `src/state/persistence.test.ts`.

## History
- ADR-031 (2026-11-25) bound results via the object identity of the immutable automaton and the revision number as an interim solution until the content hashes of M6. ADR-032 (2026-11-25) replaced this by the semantic hash. Merged into this record on 2026-11-26.
- 2026-11-28: amended by ADR-116 (the other test worlds are checked once the chosen one passed; no „Alle Gärten testen“ button).
