# ADR-130: Garden style as a device preference, dressed after the layout per level

**Status:** Accepted (2026-12-03; delegated to the coding agent by the project owner, PD-068); amended by ADR-131 (2026-12-03): the decoration grows in themed patches  
**Applies to:** Pandomat v1

## Context
PD-068 makes the variety of the garden a setting: four varieties for rocks and bonsais, five decoration levels and mirrored bamboo, with "one level" as the unit that shares its shapes. ADR-129 chose shapes inside `layoutWorld` from the cell or the bonsai index and the world size; the decoration sat in cell corners. The test gardens of one level can have different sizes, the layout has several entry points (`layoutWorld`, `interpolateFrame`, `posedFrame`, `celebrationFrame`), and the renderer does not know the level.

## Decision
- **Model:** `core/garden-style.ts` defines `GardenStyle` (`rocks`, `bonsais`: 1–4; `decor`: 1–5; `mirrorBamboo`), the defaults and a tolerant `parseGardenStyle`. It lives in `core` only because `state` and `render` share it, like the outfits.
- **Preference:** `state/garden-style.ts` stores the style as JSON under the device key `pandomat:garden-style`; `GardenSection` in the settings changes it.
- **Seed:** a `GardenSeedContext` (React) carries the level id on the level page and in the level editor; `WorldView` passes it to the renderer as `RendererState.gardenSeed`, or an explicit `gardenSeed` prop (the settings preview). Without one, the world size is the seed.
- **Dressing after the layout:** `layoutWorld` again places the original rock and bonsai centred and records a bonsai's index. `dressPlacement(placement, look, tile)` in `render/garden.ts` gives rocks and bonsais their shape, side and ground line and the bamboo its side; `WorldRenderer.drawPlacements` applies it to every placement, so all layout entry points get the same look. The ground-line offset is constant per shape, so interpolated (pushed) bonsais stay correct.
- **Shapes per variety:** `allowedShapes` returns the original (1), one (2) or three (3) shapes ordered by the seed, or all (4). Rocks pick among them by cell, bonsais take turns by index from a start the seed chooses; from variety 3 on the side is chosen per rock cell or bonsai index.
- **Decoration:** `DECOR_STAGES` gives share of cells, pieces per cell, kinds (the calmest first) and size range per level; pieces lie at free positions up to a tenth of a cell beyond their cell, turned, clamped inside the board. The ground is redrawn when size, seed or decoration level change.
- **Renderer API:** `WorldRenderer.create(host, outfit, style)` and `setGardenStyle(style)`, which redraws the scene shown.

## Alternatives
- **Passing the look into every layout function:** four signatures and their tests would change; one dressing step at drawing time is enough because nothing else reads shapes.
- **The world size as the only seed:** test gardens of different sizes in one level would get different bonsais, against PD-068.
- **A profile preference:** the style is about the screen, like reduced motion, not about a learner's work.
- **Decoration away from occupied cells or in a grid:** it would jump with moving objects or look like marks.

## Consequences
- ADR-129's rules for choosing shapes and the corner decoration are replaced; its ground line, sprite metrics and garden module stay.
- Renderer doubles in unit tests implement `setGardenStyle`.
- The render lab takes `?garden=<json>`; the seed of a lab case is its name.

## Evidence
- `src/render/garden.test.ts`: varieties 1–4 (one shape per level, at most three, all), mirroring, `dressPlacement` on the ground line, ghosts like their cell, decoration levels 1–5 with share, kinds and sizes, free and turned positions inside the board.
- `src/core/garden-style.test.ts`, `src/state/garden-style.test.ts`, `src/ui/settings/GardenSection.test.tsx`, `src/ui/world-editor/WorldView.test.tsx` (style and seed reach the renderer).
- `e2e/garden.spec.ts` (all browser projects) and the pixel baselines `shapes` and `world-12-garden-max`.

## History
- 2026-12-03: recorded together with PD-068; amends ADR-129.
- 2026-12-03: amended by ADR-131 (PD-069): `DECOR_STAGES` per cell replaced by themed patches.
