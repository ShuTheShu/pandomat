# ADR-125: The state diagram fits its measured content between 65 % and 160 %

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-061)
**Applies to:** Pandomat v1
**Amends:** ADR-107 (the extra fit margin above the states)

## Context
The diagram fitted itself with React Flow's `fitView` once the nodes were measured and when the number of states changed. `fitView` knows only the node bounds; the HTML rule labels lie outside them, so ADR-107 kept a margin of 140 px at the top. A small program was shown small on a large canvas, and a large program shrank on a phone until the chips of PD-061 could not be read.

## Decision
- **Measured bounds.** `contentBounds` reads the rectangles of the nodes, the edge paths and the edge labels in the page and converts them to diagram units (`screenToFlowPosition`).
- **Fit with limits.** `fitContent(root, flow, minZoom)` sets the viewport so that the bounds fit with 24 px padding, with the zoom between `minZoom` and 1.6 (`FIT_MAX_ZOOM`); the arithmetic is the pure `fitViewport` in `src/ui/program/diagram-fit.ts`. If the content fits, it is centred; if it is larger than the canvas even at `minZoom`, it starts at its top left corner, where the start state usually is.
- **When.** `AutoFit` fits with `minZoom` 0.65 (`FIT_MIN_ZOOM`) two animation frames after the nodes are measured (the labels are placed after the nodes), when the number of states changes and when the canvas changes size (`ResizeObserver`).
- **„Ganzes Diagramm zeigen“** (`FitAllButton`, in React Flow's `Controls` instead of its own fit button) fits everything with `minZoom` 0.2 and a 200 ms transition.
- If nothing is measured yet (for example in jsdom), both fall back to `fitView(FIT_OPTIONS)`.

## Alternatives
- **`fitView` with more padding:** fits the nodes only, cuts labels or wastes room depending on where they are, and has no lower limit that keeps a large diagram readable.
- **No upper limit:** a diagram with one or two states would be blown up to fill a large canvas.
- **No lower limit, always everything in view:** on a phone the chips of a larger program become unreadable; the table is the main editor there anyway (ADR-010), and the button shows the whole diagram on request.

## Consequences
- On phones a larger diagram starts at its top left and needs panning or the button.
- The fit depends on the real layout of the page; it cannot run in jsdom.

## Evidence
- `src/ui/program/diagram-fit.test.tsx`: centring, both zoom limits, the top-left start of content that is too large and „Ganzes Diagramm zeigen“ with its lower minimum (`fitViewport`).
- Measuring the page (`contentBounds`) cannot run in jsdom; the E2E suites that open the graph (`e2e/program.spec.ts`, `e2e/guides.spec.ts`) and the pixel baseline `graph-three-states` cover it in the browser.

## History
- 2026-11-28: written with PD-061 (prototype branch `proto/08-graph-chips`).
- 2026-11-28 (quality round): the viewport arithmetic moved unchanged into `fitViewport` and got unit tests; the open check of the zoom limits is closed.
