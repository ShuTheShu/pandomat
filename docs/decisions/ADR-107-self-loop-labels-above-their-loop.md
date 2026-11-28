# ADR-107: Self-loop labels stand above their loop; further loops arch around them

**Status:** Accepted (2026-11-27; requested by the project owner, implementation details by the coding agent); amended by ADR-124 and ADR-125 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
- [ADR-070](ADR-070-state-diagram-edge-routing.md) stacks self-loops above their state and puts each label centred on the top of its loop. The label is opaque, so it covered most of the loop: in the reference image of the state diagram only the arrowhead of „Regel 2“ (Rule 2) peeked out below its label.
- A rule with several actions or a badge („zuletzt ausgeführt“ – last executed) has a taller label and hid the loop completely. Stacked loops kept a fixed distance of one estimated label height, so a taller label also covered the next loop.
- After tester feedback #1–#27 the project owner asked on 2026-11-27 to fix „Die Schleifen-Kante im Graphen kann ihre eigene Beschriftung kreuzen“ (the self-loop edge in the graph can cross its own label).

## Decision
- **The label stands on top of its loop**, anchored at its bottom centre (`translate(-50%, -100%)`), 6 px above the loop's highest point (`LOOP_LABEL_GAP`). The loop is visible whatever the label's height.
- **The first loop of a state** stays the small drop shape (both ends on the top border, 24 px left and right of the centre).
- **Every further loop of the same state is an arch** around the loops and labels inside it: straight sides and a flat top with rounded corners, 14 px (`ARCH_MARGIN`) outside the widest inner label and loop and above the highest inner label. Its feet are 18 px further apart per loop, so the arrowheads do not coincide.
- **Label sizes are measured** in the page (`offsetWidth`/`offsetHeight`, independent of the zoom, followed by a `ResizeObserver`) and kept per diagram. An arch is computed from the measured sizes of the labels inside it; before the first measurement the estimate of ADR-070 (200 × 54 px) applies.
- Edges between different states are unchanged.

## Alternatives
- **Labels beside the loops:** with stacked loops a label stands next to the leg of the next loop out, so it is unclear which loop it belongs to.
- **Labels above, loops nested as today (same width):** the legs of an outer loop would run behind the labels of the inner ones.
- **Estimating the label height from the text length:** breaks with font size, badges and word wrapping; the page knows the real size.
- **Spreading the loops around the state (top, bottom, sides):** the sides are where edges to other states run, and loops below the state collide with the next band of the layout (ADR-039).

## Consequences
- `selfLoopGeometry(box, inner)` and `innerLoops(transitions)` in `src/ui/program/edge-geometry.ts`; `LabelSizes`, `useLabelSizes` and `useMeasuredLabel` in `src/ui/program/ProgramGraph.tsx`.
- Labels now reach higher above a state, so the diagram's fit view keeps 140 px instead of 110 px at the top. *Amended by ADR-125:* the fit measures the labels; the margin applies only to the fallback without measurements. Many stacked loops can still reach beyond the fitted area, as before; the learner can zoom out.
- Amends the self-loop bullet of ADR-070. The visual baseline `graph-three-states` changed (ADR-052).

## Evidence
- `src/ui/program/edge-geometry.test.tsx` (`self-loops never cross a label …`): the drop stays below its label; every arch passes above and beside the inner label and loop and carries its own label on top; a taller inner label lifts the arch.
- Visual baseline `e2e/visual.spec.ts-snapshots/graph-three-states-chromium-desktop-win32.png`; manual check in Chromium of a single loop with four actions and „zuletzt ausgeführt“, and of three stacked loops with labels of one to four lines.

## History
- 2026-11-27: recorded after the owner's request; amends ADR-070.
- 2026-11-28: amended by ADR-124 (every rule label is measured and labels avoid each other) and ADR-125 (the diagram fits its measured content, so the fixed margin above the states is no longer used).
