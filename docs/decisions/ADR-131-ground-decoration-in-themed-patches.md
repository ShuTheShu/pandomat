# ADR-131: Ground decoration in themed patches on a jittered grid

**Status:** Accepted (2026-12-03; delegated to the coding agent by the project owner, PD-069)  
**Applies to:** Pandomat v1

## Context
PD-069 asks for more decoration and for a distribution that is not plain chance: cherry blossoms in one corner, pebbles in another. ADR-130 decided per cell whether it gets pieces (`DECOR_STAGES` with a share of cells, pieces per cell and the calmest kinds first). That spreads every kind evenly, so no part of the garden has a character of its own. The decoration must stay deterministic per level, independent of the moving objects, inside the board, and cheap to draw once per ground.

## Decision
- **Themes:** `DECOR_THEMES` in [`src/render/garden.ts`](../../src/render/garden.ts) groups the kinds into five themes with weights and a radius, ordered from the calmest: `gravel`, `moss`, `meadow`, `cherry`, `ginkgo`. `LOOSE_DECOR` (pebbles, tuft) are the single pieces between the patches.
- **Patches on a jittered grid:** `decorPatches(size, look)` lays a grid of places about `spacing` cells apart over the board; each place gets a patch with a level's `chance` (the first place always, so small gardens show the level), moved inside its grid cell by the seed. The theme is `themes[(start + i + 2 j) mod n]` with a seeded `start`: with three or more themes no two neighbouring places (also diagonal) share a theme.
- **Pieces:** `groundDecor` puts `pieces` pieces per patch at a seeded angle and a distance of `radius · k^0.85`, which makes the middle denser, chooses the kind by the theme's weights and adds loose calm pieces to a `loose` share of cells. Positions wrap around the board like the torus and are then kept inside it. Every piece records its `theme`.
- **Levels:** `DECOR_STAGES` holds `spacing`, `chance`, `pieces`, `spread`, `loose`, `themes` and `size` per level 2–5. On a 20 × 20 garden about 0.3, 0.9, 2.3 and 4.2 pieces per cell (mean of 30 seeds); pieces 0.18–0.42 of a cell.
- **Sprites:** `decor-leaf.svg` (orange-brown) is removed; eight decoration kinds remain.
- **Turning (added 2026-12-03):** `LYING_DECOR` (pebbles, petals, blossom, ginkgo, flowers) turn freely; the upright kinds (tuft, sprout, moss) lean by at most `UPRIGHT_LEAN` (0.15 rad) and are mirrored by the seed. `DecorPlacement.mirrored` carries it; the renderer flips the sprite.
- **Start page (added 2026-12-03):** `HomeHero` draws the same ground as an inline SVG (sand tones, the grain as a pattern, `groundDecor`, grid lines) under its five objects, dresses rock, bonsai and bamboo with `rockShape`, `bonsaiShape` and `bambooMirrored` and stands them on their ground line; its seed is `gardenSeed('start-page')`. A Pixi canvas for a picture of ten cells would load the renderer on the start page.

## Alternatives
- **Noise fields (Perlin or value noise) per kind:** smooth regions, but more code and harder to guarantee that themes differ next to each other or that every level shows something on a small board.
- **Weighting kinds per board quarter:** simple, but every garden would put the same theme in the same quarter and the quarters would show as straight borders.
- **Patches anchored at rocks (moss at the foot of a rock):** pleasant, but the ground would depend on the objects, and the level editor would have to redraw it with every rock; ADR-129 keeps the decoration independent of the objects.
- **Keeping the per-cell decision and only raising the numbers:** more pieces, but still no corners with a character, which PD-069 asks for.

## Consequences
- At „Sehr viel“ a 20 × 20 garden draws about 1,700 decoration sprites once per ground; the step drawing is unchanged.
- `DecorPlacement.cell` is replaced by `theme`.
- Every pixel baseline with sand changes, and so do the documentation screenshots.

## Evidence
- `src/render/garden.test.ts`: every decoration sprite is used and the leaf is gone; more and larger pieces of more themes per level, „Viel“ over 1.4 and „Sehr viel“ over 3 pieces per cell; pieces lie within their patch (across the edge); patches in every quarter and neighbours of different themes; a 3 × 3 garden gets one patch; free positions and turns; levels differ.
- `e2e/visual.spec.ts` with renewed baselines, among them `world-12-garden-max`; `docs/media/screenshots/` recaptured.

## History
- 2026-12-03: recorded together with PD-069; amends ADR-130.
- 2026-12-03: upright decoration leans instead of turning; the start page garden uses the same ground (both added to PD-069).
