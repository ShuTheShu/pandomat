# ADR-068: Panda sprites generated from shared vector shapes

**Status:** Accepted (2026-11-25; feedback of the project owner, implementation details by the coding agent); amended by ADR-119 (2026-11-28)  
**Applies to:** Pandomat v1

## Context
After M5 the project owner asked for panda animations and a cuter panda. The owner generated the reference images in `docs/design/references` and allowed their use; they contain size and direction contradictions (`ASSET_PROVENANCE.md`).

## Decision
- The panda is redrawn in the shape language of the reference images: big round head, small body, slanted eye patches with highlight, cheeks.
- 3 views × 5 poses (rest, two steps, bending, joy), generated with `tools/generate-panda-sprites.mjs` from shared shapes in one shared box. Only the south view has eyes; west mirrors east (ADR-029). *Amended by ADR-119:* a sixth pose, sad.
- Animations are a pure, tested function (details in `ui-and-interactions.md`). After a normal halt the panda jumps twice for joy; with reduced motion this is omitted.

## Alternatives
- **Cut panda frames out of the reference images:** raster images with size and direction contradictions; vector shapes stay sharp at every zoom level.

## Consequences
- 15 panda sprites instead of 3; all share box and metrics, so sizes do not jump.
- The pixel budget of the visual regression had to change to notice the new graphics (ADR-052).

## Evidence
`src/render/layout.test.ts` (poses, movements, joy), `tests/spec/sprites.test.ts` (shared box, eyes only facing south); new visual baselines for panda and animations.

## History
- Split from ADR-034 on 2026-11-26.
- 2026-11-28: amended by ADR-119 (PD-056): a sixth pose `sad` (18 sprites per outfit); in levels the jump for joy follows only a passing run, a missed goal makes the panda sad.
