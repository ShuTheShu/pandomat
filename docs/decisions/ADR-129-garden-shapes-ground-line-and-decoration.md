# ADR-129: Garden shapes, a shared ground line and ground decoration

**Status:** Accepted (2026-12-03; delegated to the coding agent by the project owner, PD-067); amended by ADR-130 (2026-12-03): shapes are chosen per level in the garden style, the decoration lies freely  
**Applies to:** Pandomat v1

## Context
PD-067 gives rocks four shapes and bonsais three, a textured sand ground and small decoration in the cells. The renderer drew one sprite per object kind, centred in its cell, on a two-tone checkerboard. The world model has no place for a look: a rock or bonsai is a `Cell`, and the engine must stay unaware of shapes (ADR-019). Shapes must not flicker while the program runs, a pushed bonsai must keep its shape, and shapes of different heights must still stand on the same line.

## Decision
- **Pure garden module.** [`src/render/garden.ts`](../../src/render/garden.ts) decides everything that only changes the look: `rockSprite(cell, size)`, `bonsaiSprite(index, size)`, `sandTone(cell)` and `groundDecor(size, tile)`. It hashes integers with `gardenHash` (MurmurHash3, 32 bit); no `Math.random`, no state.
- **Identity of a shape.** A rock is fixed, so its cell (and the world size) chooses its shape. A bonsai is identified by its index in `world.bonsais`: a push replaces the cell at the same index (`core/actions.ts`), so the shape travels with the bonsai. The shapes of one garden take turns from a start that the world size chooses, so three bonsais are three different shapes.
- **Ground line.** `SpriteMetrics.footY` gives the shadow centre of a rock or bonsai sprite as a fraction of its height. `GROUND_LINE` is where the original shape (`rock`, `bonsai`) touches the ground when centred, and `groundedAnchorY(id)` places every other shape on that line; the original shapes therefore keep their exact position.
- **Ground.** Each cell is filled with one of four sand tones, a seamless 47-unit grain tile (`ground-sand-grain.svg`) lies over the cells as a `TilingSprite`, and the decoration sprites (`decor-*.svg`, 0.24 of a cell) sit in a cell corner under the grid. Tones, grain and decoration depend only on the world size and are redrawn only when it changes; the grid is still redrawn with every state.
- Layout code finds rocks and bonsais by layer (`rocks`, `bonsais`), not by sprite id.

## Alternatives
- **A shape field in the world or level data:** would let authors choose, but it changes the stored format, the editor and the engine's world type for something without meaning in the game.
- **Choosing a bonsai's shape from its start cell:** the renderer only sees the current world, not the start; the index is available everywhere and survives pushes.
- **Random shapes per session:** the same level would look different on every visit and in every screenshot baseline.
- **Drawing the grain as circles per cell:** thousands of shapes in a 20 × 20 world on every redraw; one tiling texture is cheaper.
- **Decoration that avoids occupied cells:** it would jump when the panda or a bonsai moves; lying under the objects is calmer.

## Consequences
- Removing a bonsai in the world editor can change the shape of the bonsais after it in the list; the game is unaffected.
- Eleven new SVG files in `src/assets/sprites/` with manifest entries and asset licences; no new dependency.
- Pixel baselines of every scene with sand change; a render-lab case `shapes` shows all rock and bonsai shapes side by side.

## Evidence
- `src/render/garden.test.ts`: hash range and determinism, every shape and tone occurs, bonsais of one garden differ, at most one decoration per cell in a corner, under a quarter of a cell.
- `src/render/layout.test.ts`: every shape stands on its ground line inside its cell, the original shapes stay centred, a pushed bonsai keeps its shape.
- `src/app/render-lab-cases.test.ts` and `e2e/visual.spec.ts` (`shapes` and the updated baselines).
- `tests/spec/sprites.test.ts`: view boxes, titles and manifest entries of the new sprites.

## History
- 2026-12-03: recorded together with PD-067.
- 2026-12-03: amended by ADR-130 (PD-068): how shapes are chosen and where decoration lies.
