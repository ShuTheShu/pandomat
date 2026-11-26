# ADR-053: The world is read-only while a run exists

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-006, ADR-007 and ADR-028)  
**Applies to:** Panda Garden v1

## Context
`requirements.md` §C and AGENTS.md require the debugger to work on immutable snapshots, not on editable source data. In the sandbox the world editor and the simulation share the world area.

## Decision
- The first start or single step creates the run from the current world and the current program.
- As long as a run exists, the world area shows the run's snapshot read-only, with a notice. To edit the world, the simulation is reset.
- Changes to the program (not to the layout) or to the world make an existing run stale (PD-006). *Amended by ADR-103 (2026-11-26): they discard the run; the debugger starts over.*

## Alternatives
- Keep the world editable during a simulation: contradicts the snapshots required by `requirements.md` §C.

## Consequences
The same rule applies in learn mode and the level editor: the definition of a test world and the simulation snapshot stay separate (ADR-016).

## Evidence
Unit tests of the simulation controller; `e2e/program.spec.ts` in all six projects.

## History
- Split from ADR-030 on 2026-11-26.
- 2026-11-26: the stale bullet amended by ADR-103 (a change discards the run, tester feedback #17).
