# ADR-120: The level world takes the free screen height (`useFitWorldHeight`)

**Status:** Accepted (2026-11-28; coding agent, on the project owner's decision PD-057)
**Applies to:** Pandomat v1

## Context
On wide screens the world of a level had a fixed height. With the task above it, the test button below it and the debugger dock at the bottom edge (ADR-080), the test button or the world's lower part often lay below the screen. PD-057 asks that task, world, test button and dock fit on one screen, with the world at most half the screen high. The height of what stands above the world changes during a visit (notices, the guide bar, a result), and flat acceptor beds need much less height than a square garden.

## Decision
- **A pure function** `fitWorldHeight(input)` in `src/ui/learn/useFitWorldHeight.ts` computes the canvas height from the viewport height, the canvas top, its width, the height of the buttons below the world and of the dock, and the board size (`boardSize`): the free space (minus 16 px) clamped between a minimum (288 px, or less when the board needs less at full cell size) and a maximum (half the viewport, at most 544 px), and never taller than the board needs at the canvas width (with cells of at least 48 px).
- **A hook** `useFitWorldHeight(panel, enabled, world)` measures `.world-canvas`, the test bar or direct-control buttons (`.test-bar`, `.direct-play`) and the dock (`.debugger.is-dock`) in the world panel and sets the CSS variable `--fit-world-height` on it. It measures again on `resize` and whenever `document.body` changes size (`ResizeObserver`); the canvas height does not move the canvas top, so this settles after one round. Disabled, it removes the variable.
- `LevelStage` enables it from 1024 px (`useMediaQuery('(min-width: 1024px)')`); the stylesheet uses the variable as the canvas height. The PixiJS renderer is unchanged: `WorldRenderer.fit` fits the board into the smaller host.

## Alternatives
- **CSS only** (`max-height: 50dvh`, `clamp()`): CSS cannot subtract the changing height of the content above the world, of the buttons below it and of the dock.
- **A fixed layout of 100 vh:** already rejected in ADR-080 – task, help and result need a variable height.
- **Smaller cells in the renderer:** the renderer already fits the board into its host; the problem was the host's height, which only the page layout knows.

## Consequences
- Narrow screens keep their layout; there the world is a view of its own (ADR-010).
- The two-column direct-control layout and the question card beside the world in „Was passiert?“ levels (PD-057) are layout details in `LevelPage`; they need no new mechanism.
- The function is tested without a browser; the hook's measurements run in the real page only.

## Evidence
- `src/ui/learn/useFitWorldHeight.test.tsx` („fitWorldHeight“): fills the space left above the buttons and the dock; never more than half the screen; a readable garden on a low screen, even if the page then scrolls; a flat bed only as high as its full-size cells need; never taller than the board at full width.

## History
- 2026-11-28: written with PD-057 (prototype branch `proto/03-fit-screen`).
