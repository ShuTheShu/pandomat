# ADR-029: World rendering with SVG sprites and a pure layout function

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-001, PD-010, ADR-005, ADR-008 and ADR-022, not proof of implementation)  
**Applies to:** Panda Garden v1

## Context
`visual-guidelines.md`, `requirements.md` §C and ADR-008 set rules (sizes, blossom overlay, torus hint) but left open the sprite format, concrete sizes and overlay anchors, and how drawing is organized.

## Decision
- **Sprites:** hand-written SVGs in `src/assets/sprites/` with a tight `viewBox`; PixiJS rasterizes them at 3× resolution. West is the mirrored east view; all panda directions share one `viewBox`.
- **Layout:** a pure function `layoutWorld` (no PixiJS) computes every sprite position and size. Layer order: rocks, bonsais, free blossoms, panda, overlay. Covered blossoms sit in the overlay in front of their object at **unchanged size**. Sizes and anchors are listed in [`ui-and-interactions.md`](../specification/ui-and-interactions.md) ("World view").
- **Rendering** happens only on changes (no permanent ticker).

## Alternatives
- PNG sprites or a sprite atlas: less sharp when zooming, harder to check.
- Pixi Graphics in code: no standalone, checkable asset.

## Consequences
- PixiJS (WebGL) is loaded only with the world editor (code splitting).
- New sprites need an entry in `src/render/sprites.ts`, `python tools/update_asset_manifest.py` and new baselines (`pnpm exec playwright test e2e/visual.spec.ts --update-snapshots` after visual review, ADR-052).
- Not in M3: animations for moving, picking up and placing belong to the simulation view (M4, visual regression case 3). Decorations are validated but not drawn yet because there is no catalog of decoration kinds; design and editing follow with the graphics polish (M6) at the latest.

## Evidence
- Unit tests of layout and sprite metadata (`src/render/layout.test.ts`), editing commands (property test), store and navigation.
- `e2e/world-editor.spec.ts` in all six projects (Chromium, Firefox, WebKit; desktop, tablet, phone) including axe.
- `e2e/visual.spec.ts` with 13 baselines (M3), including a check of the drawn sprite sizes.

## History
- Recorded 2026-11-25 as "World rendering and world-editor interaction", which bundled several decisions.
- Split on 2026-11-26: torus edge strip → ADR-050; shrinking a world → ADR-051; visual regression → ADR-052; keyboard operation, new-world defaults, camera, „Reset“ and other world-editor details → `ui-and-interactions.md`. The camera rule "mouse wheel zooms" was changed by ADR-038.
- Panda sprites have been generated from shared shapes since ADR-068.
