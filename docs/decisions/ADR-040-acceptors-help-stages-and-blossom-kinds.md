# ADR-040: The acceptor is a restricted automaton of the same engine

**Status:** Accepted (2026-11-26; concept `docs/concepts/acceptors-and-languages.md` accepted by the project owner, implementation details by the coding agent; extends ADR-003, ADR-004 and ADR-015, implements PD-012)  
**Applies to:** Pandomat v1

## Context
The project owner accepted the concept for acceptors, words and languages with its recommendations and added: longer words; a sensor „Blüte?“ (Blossom?) with more than two answers; at first an explicit end-of-word rule in every state, later implicit; later a silent no; at first the implicit action "forward" visible; a concept for switching easily. Then came the order: „Bitte setze das entsprechend um.“ (Please implement it accordingly.)

## Decision
- `Automaton.kind: "acceptor"`; states have `accepting` (true, false, or missing = still open).
- Phase 1 of validation enforces the restrictions:
  - every state selects exactly `blossomKind` (`ACCEPTOR_SENSOR_NOT_ALLOWED`);
  - every rule has exactly the action `move` (`ACCEPTOR_ACTION_NOT_ALLOWED`);
  - no rule leads to `STOP` (`ACCEPTOR_STOP_NOT_ALLOWED`);
  - `accepting` exists only on acceptors (`ACCEPTING_ON_MEALY`).
- `step.ts` stays unchanged. New are only the **end check before and after every step** (`simulation/acceptor-run.ts`) and the run result `verdict` and `haltReason` (`endOfWord`, `noRule`). The end check is not a step; a word of length `n` needs at most `n` steps.
- **Beds** are created by `wordWorld(word)`: the word in row 1, then an end-of-word cell and a rock; width `max(3, n + 2)`, height 3. Only the word is stored. Beds are therefore exempt from the world size 20; their limit is `wordLengthMax` = 40.
- Validation and run receive the **context** `{ alphabet, stage }` from the level or the sandbox project.
- The `accepting` flag stays in the canonical form of acceptors even as `false`, because it means "decided: no".

## Alternatives
No alternatives were recorded for the engine part.

## Consequences
- New modules `core/acceptor.ts` and `simulation/acceptor-run.ts`.
- New diagnostic codes as in `diagnostics-and-run-status.md`.
- `tools/validate_bundle.py` checks acceptors independently, with its own implementation.

## Evidence
- `fixtures/golden/acceptor-cases.json`: 14 cases, checked by TypeScript and Python.
- `src/simulation/acceptor.test.ts`: beds, stages, runs, debugger, editing, property test trap state = silent no.

## History
- Recorded 2026-11-26 as "Acceptors, help stages and blossom kinds".
- Split on 2026-11-26: help stages → ADR-081; blossom kinds and sensor „Blüte?“ → ADR-082; acceptor levels, learning path, editor and sandbox → ADR-083; format in schema version 1 → ADR-073; acceptor table as one card per state → `ui-and-interactions.md`.
- 2026-12-06: amended by [ADR-135](ADR-135-nondeterministic-acceptors.md) (PD-079): acceptors may be nondeterministic (several next states, jumps) where the level rule allows it; they then run as sets of states or as a chosen run.
- 2026-12-06: amended by [ADR-136](ADR-136-patterns.md) (PD-081): an acceptor may be described by a pattern; its position automaton runs on the set semantics, and a written pattern is checked on the whole language.
