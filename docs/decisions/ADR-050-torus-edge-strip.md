# ADR-050: Edge strip that explains the torus

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-001 and ADR-005)  
**Applies to:** Panda Garden v1

## Context
PD-001 requires the world view and the world editor to explain the wrap-around behavior; a visible border must not suggest a wall. The form of that explanation was open.

## Decision
- A border strip one cell wide shows the opposite cells faintly (35 % opacity).
- A dashed green line marks the world edge instead of a wall; the world editor shows a hint text.
- Clicks into the edge strip do nothing.
- „Gesamtansicht“ (Fit to view) shows the world including the edge strip.

## Alternatives
- Arrow markers at the edge: explain less vividly *what* lies beyond the edge.

## Consequences
The renderer draws the strip from the same layout function as the world (ADR-029); the strip is not part of the world data.

## Evidence
`e2e/world-editor.spec.ts` and the visual baselines in `e2e/visual.spec.ts`.

## History
- Split from ADR-029 on 2026-11-26.
