# ADR-070: State diagram edges float between node borders and bend around other states

**Status:** Accepted (2026-11-25, extended 2026-11-26; feedback of the project owner, implementation details by the coding agent); amended by ADR-124 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
- After M5 the owner reported that edge labels in the graph overlapped.
- On 2026-11-26 the project owner sent two screenshots in which the edge „Zustand 1 → Stopp“ (State 1 → Stop) ran right through the state „Drehen“ (Turn). Edges ran as gentle curves between node centers and did not avoid other states.

## Decision
- **Floating edges:** edges run from node border to node border instead of from fixed handles; the handles remain for dragging new rules.
- **Lanes:** all edges of a pair of states form one group regardless of direction, on separate, centered lanes. The lane spacing is the extent of the label along the normal.
- **Self-loops** are stacked above the state. *Amended by [ADR-107](ADR-107-self-loop-labels-above-their-loop.md): the label stands above its loop, and further loops arch around the inner labels.*
- **Bending around obstacles:** if an edge or its label would touch another state, it bends further outward in steps of 70 px. *Amended by ADR-124:* it also avoids the labels of the edges placed before it, where it can without touching a state. It first tries the side that leads away from its neighboring lanes, with at most five attempts per side. Edges without an obstacle stay unchanged.

## Alternatives
- **React Flow Bézier curves at fixed handles:** overlaps with opposing edges and long lines across the diagram.
- **Real edge routing around obstacles (polylines):** unnecessarily complex for calm, child-friendly curves; bending solves the observed cases.

## Consequences
The visual baseline of the state diagram changed with each step (ADR-052).

## Evidence
`src/ui/program/edge-geometry.test.tsx`: no overlap at any angle, edges at the node border; an edge through a third state bends out, without an obstacle it stays the same.

## History
- Floating edges and lanes from ADR-034 (2026-11-25); bending from ADR-039 (2026-11-26). Merged into this record on 2026-11-26.
- 2026-11-27: self-loop labels amended by ADR-107.
- 2026-11-28: amended by ADR-124 (PD-061): labels are measured chips; an edge also bends around the labels placed before it; the estimate before measuring is 200 × 84 px.
