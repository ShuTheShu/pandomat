# ADR-030: Separate world and program documents with their own undo histories

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within ADR-009, ADR-020 and ADR-022, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
The sandbox combines a world editor and a program editor (table and graph, ADR-009) on one screen. ADR-022 requires undo/redo per open document but did not say how world and program relate.

## Decision
- World and program are separate documents, each with its own undo history.
- The program document comprises the automaton and the graph layout. Node moves can be undone but never make a run stale and do not change the automaton hash (ADR-020).
- Ctrl+Z and Ctrl+Y act on the area that has focus.

## Alternatives
- One shared undo for world and program: confusing when an undo changes the world while one is working on the program.

## Consequences
- Learn mode and the level editor (M5) reuse the same areas: program, debugger and world view; in the level editor each test world has its own undo history.
- Until persistence (M6, ADR-032) the sandbox survived only until a reload.
- Development server: PixiJS and React Flow are pre-bundled (`optimizeDeps`). Otherwise Vite reloads the page the first time the graph opens, and the unsaved sandbox state is lost.

## Evidence
- Unit tests of the automaton commands (including a property test), the program store and the simulation controller with fake timers, and of the animation interpolation.
- `e2e/program.spec.ts` in all six projects including axe.
- Visual baselines for graph, table (0/1/5 sensors) and animation frames.

## History
- Recorded 2026-11-25 as "Sandbox workspace, program editors and debugger operation", which bundled several decisions.
- Split on 2026-11-26: world read-only while a run exists → ADR-053; default graph layout → ADR-039 (the three-column grid of 320 × 220 was replaced by ADR-034 and ADR-039); layout breakpoints, defaults of new states and rules, graph operation, markers, simulation controls, speeds and animation → `ui-and-interactions.md`.
