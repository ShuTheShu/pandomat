# ADR-028: Simulation history with checkpoints and deterministic replay

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – product/architecture decision, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The debugger must step back exactly to step 0 (game-semantics §7); runs can last up to 100 000 steps (PD-005/PD-007). Full world snapshots per step can take several hundred MB with many blossoms.

## Decision
- For **every** step a small entry is stored: step index, state before/after, transition ID, sensor values read, actions executed.
- Full immutable snapshots (world, state, step, status) are kept as checkpoints at step 0 and then every 100 steps, plus an LRU cache of the 256 most recently visited snapshots.
- Step back / jump: load the nearest checkpoint ≤ target and recompute deterministically to the target with the unchanged automaton snapshot.
- The snapshot that ended a run (halted, error, step limit, acceptor verdict) is kept as `Run.end`. Jumping back to the last step restores it instead of a "paused" snapshot, so no step follows the end; a new step from an earlier position replaces the recorded future and its end.
- History, checkpoints and cache live in `simulation/` and are framework-free.

## Alternatives
- Full snapshot per step: simple, but a memory risk on Android.
- Inverse operations: error-prone (e.g. pushing a bonsai across edges).

## Consequences
Backward steps are exact because the engine is deterministic; the cost of a jump is bounded by 100 replay steps.

## Evidence
Property test: for random programs and worlds, the reconstructed snapshot of every step is canonically equal to the one computed forward; memory test with 100 000 steps on 20×20.

## History
- Translated to English on 2026-11-26.
- 2026-11-26: end snapshot added after the review found that the history slider allowed a step from STOP and a step beyond `maxSteps` (`src/simulation/run.test.ts`).
