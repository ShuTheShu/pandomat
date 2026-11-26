# ADR-072: Direct-control levels with difficulty 0

**Status:** Accepted (2026-11-26; requirement of the project owner, implementation details by the coding agent; amended by ADR-037)  
**Applies to:** Panda Garden v1

## Context
M6.5 brief: some levels with **difficulty 0** – no automaton, only direct control. Later levels no longer need direct control.

## Decision
- The level format gets an optional field `mode: "program" | "direct"` (missing = `program`). `metadata.difficulty` now allows 0 to 5; 0 stands for direct control (built-in levels: a test enforces the coupling; the level editor sets it on a mode switch). `mode` belongs to the level semantics: switching it after work has started creates a new revision (PD-004, ADR-055).
- In a direct-control level the child steers the panda with buttons on a practice copy of the selected test world (ADR-058).
  - Failed actions change nothing and do not count. „Schritt zurück“ (Step back) takes actions back; the test world's `maxSteps` limits the number of actions.
  - „Fertig – Panda hält an“ (Done – panda stops) counts as a normal halt; then the criteria are checked on the steered world (`checkDirectAttempt`).
  - The level is completed when all required worlds have passed this way.
- Direct-control levels have no program, table, graph or debugger and no „Alle Gärten testen“ (Test all gardens).
- **Reference solutions:** for built-in direct-control levels the reference is an automaton without sensors whose rules carry out the action sequence, so the same engine CI checks all levels. Custom direct-control levels adopt the steered sequence as their reference (`actionSequenceAutomaton`).
- Since ADR-091 `actionSequenceAutomaton` packs up to 20 steered actions into the rule of one state (one state per 20 actions). Sequences of more than 1000 actions (50 states × 20, PD-007) do not confirm the solvability of a custom level.

## Alternatives
- **Direct-control levels as program levels with a hidden editor:** the child would still have needed an automaton; „Fertig“ as the halt is more honest and simpler.

## Consequences
- Simulation state: history of direct control (`practiceHistory`, `practiceLog`, `undoDirectAction`) and an optional action limit.
- Level editor: field „Lösungsweg“ (Solution path).
- Since ADR-049 only the actions introduced so far are offered in direct control (ADR-045).

## Evidence
- `src/state/levels.test.ts`: direct mode, taking back, limit, reference from the action sequence.
- `src/core/level-commands.test.ts`: difficulty 0, mode in the semantics.
- `tests/golden/reference-levels.test.ts`: all references with the real engine.
- E2E `e2e/levels.spec.ts`: a direct-control level end to end, action limit.

## History
- 2026-11-26: back to 20 actions per state with ADR-091 (between ADR-037 and ADR-091 it was one state per action).
- Split from ADR-035 on 2026-11-26. Before ADR-037 a built-in reference had a single rule carrying the whole action sequence, and the reference of a custom direct-control level had one state per 20 actions.
