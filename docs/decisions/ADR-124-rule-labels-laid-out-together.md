# ADR-124: Rule labels are chips, measured and laid out together so they avoid each other

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-061)
**Applies to:** Pandomat v1
**Amends:** ADR-070 (label size and what an edge bends around), ADR-107 (measured label sizes, now for every rule edge)

## Context
PD-061 turns the label of a rule's arrow into chips: condition badges and action tiles. These labels are taller than the old one-line text. Each edge bent only around other *states* (ADR-070), with an estimated label of 200 × 54 px, so the new labels overlapped each other, above all with two sensors and „egal“.

## Decision
- **Chips.** For Mealy automata, `ProgramGraph` (`src/ui/program/ProgramGraph.tsx`) gives every rule edge `chips` (one condition per sensor of the source state, the actions). `EdgeChipsView` draws them (`aria-hidden`); the sentence of `labels.ts` stays as visually hidden text for screen readers. No arrow before the tiles and no chip for an empty action list. Acceptor edges keep their text label.
- **Measured.** Every rule label reports its size (`useMeasuredLabel`, `useLabelSizes`, ADR-107), not only self-loop labels. Before the first measurement the estimate is 200 × 84 px (`LABEL_HEIGHT`).
- **Laid out together.** `layoutEdges(edges, nodes, size)` in `src/ui/program/edge-geometry.ts` computes the geometry of all rule edges of a diagram in one pass. Self-loops come first, unchanged (`selfLoopGeometry`); their labels become obstacles. Then every other edge, in edge order, calls `floatingGeometry(…, obstacles, ownSize, labels)`, which takes the first bend (ADR-070) whose curve and label are clear of the other states and of the labels placed before; if there is none, the first whose label is clear of those labels and whose curve and label are clear of the states (the line may cross a label); then the first clear of the states only; then the straight edge. Each placed label is added to the obstacles.
- Every `RuleEdge` computes the same pure layout from `useNodes()` and `useEdges()` and draws its own entry, so the edges need no shared state beyond React Flow's.

## Alternatives
- **Avoid only the states, as before:** the chip labels overlap.
- **A label-placement or graph-layout library:** a new dependency (ADR-027), and its heuristics would replace the deterministic, library-free layout of ADR-039 and ADR-070.
- **Compute the layout once in `ProgramGraph` and pass it in the edge data:** the label sizes are measured only after the edges are drawn, so the edge data would change in a second render for every measurement; computing it in each edge from the measured sizes keeps the data flow of React Flow as it was.

## Consequences
- The result depends on the edge order: an earlier edge keeps its place, a later one bends. A new rule can therefore move the labels of later rules.
- Each edge repeats the layout of all edges. With the limits of PD-007 the diagram stays small; memoising per render is possible if it ever matters.
- Self-loop labels are placed as before; other labels are kept off them.

## Evidence
- `src/ui/program/edge-geometry.test.tsx` („rule labels do not overlap each other (PD-061: chip labels)“): of two crossing edges, the later one bends away from the earlier label; self-loops stay as they are and other labels keep off them. The earlier tests of ADR-070 and ADR-107 still pass.

## History
- 2026-11-28: written with PD-061 (prototype branch `proto/08-graph-chips`; the small arrow before the actions was removed on the owner's remark).
