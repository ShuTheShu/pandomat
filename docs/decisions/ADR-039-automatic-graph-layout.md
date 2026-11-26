# ADR-039: Automatic layout of the state diagram

**Status:** Accepted (2026-11-26; feedback of the project owner, implementation details by the coding agent; extends ADR-022)  
**Applies to:** Panda Garden v1

## Context
The project owner sent two screenshots: without stored positions, „Zustand 1“ (State 1), „Drehen“ (Turn) and „Stopp“ (Stop) stood side by side in one row, so the edge „Zustand 1 → Stopp“ ran right through „Drehen“. It could be fixed by hand; the wish was that it improves automatically. Cause: without stored positions the editor used a fixed grid (three nodes per row, „Stopp“ at the end), regardless of the rules.

## Decision
- **Automatic layout** (`src/state/graph-layout.ts`, no library, deterministic):
  - a node's layer is the smallest number of rules from the start state to it (breadth-first search). Forward rules therefore never skip a layer and do not run through a state in between;
  - „Stopp“ sits right behind its first predecessor, at the bottom of that predecessor's layer;
  - states not reachable from the start get their own layers afterwards;
  - within a layer the barycenter of the predecessors orders the nodes, so a chain stays on one line;
  - spacing: 480 px between layers (room for an edge label), 300 px between rows.
- **When it applies:**
  - as long as no position is stored, the diagram arranges itself after every change; nothing is stored;
  - on the first move of a node, all currently shown positions are adopted, so no other node jumps;
  - afterwards new states go next to a placed neighbor on the next free spot: right of the predecessor, left of the successor, otherwise right of the diagram.
- **„Automatisch anordnen“** (Arrange automatically) in the graph view discards the stored positions and returns to the automatic layout. It can be undone. The button is disabled while the diagram is already arranged automatically.
- When rules are split (ADR-037), an automatically arranged diagram stays automatic; a hand-arranged diagram gets the helper states next to their neighbors.

## Alternatives
- **Layout library (dagre, ELK):** rejected. It brings a new dependency with license review (ADR-027) and considerably more bundle size, although diagrams have at most 50 states.
- **Always automatic, without stored positions:** rejected, because it takes away the children's option to arrange their diagram themselves.

## Consequences
- Projects without stored positions look different (better) after the update. Stored positions stay unchanged.
- New store command `arrange` and helper `isAutoLayout`. `moveNode` adopts all positions on the first move.
- The visual baseline of the state diagram changes.

## Evidence
- `src/state/graph-layout.test.ts`: the owner's example, layers by shortest path, chain on one line, unreachable states, free spots for new states.
- `src/state/sandbox.test.ts`: adopting all positions on the first move, placement of new states, „Automatisch anordnen“ with undo.
- E2E: „Automatisch anordnen“ after moving, pixel baseline of the diagram.

## History
- **2026-11-25 (ADR-030):** default layout was a grid with three columns (320 × 220), STOP after the states; an automatic layout library (e.g. dagre) was rejected as an extra dependency of little use for small automata.
- **2026-11-25 (ADR-034):** grid spacing 400 × 260 instead of 320 × 220, so a label fits between neighboring states. A stored graph layout stayed; only nodes without a stored position used the new grid.
- **2026-11-26 (this record):** layered layout replaces the grid.
- Split on 2026-11-26: edges bending around states → ADR-070. Grid history merged in from ADR-030 and ADR-034.
