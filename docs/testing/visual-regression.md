# Visual regression – binding cases

1. Four panda directions at an identical cell scale, in particular **south with eyes** – in every outfit (PD-042: baselines `<outfit>-panda-*` for ninja, karate, girl, ballerina, farmer, knight, football and longhair, same size as the classic panda).
2. Blossom sprite (drawn as bamboo since PD-041) relative to the grid with an **identical rendered size** in the following contexts: alone, under the panda, under a bonsai, picking up, placing.
3. Clearly distinguishable animations for picking up/placing; logically, panda and blossom on the same coordinate.
4. Bonsai in a pot, not a large shrub/flower bush; one cell, not larger than the character ×2.
5. A rock stays within one cell; zoom 8×8/12×12/20×20 on desktop/tablet/phone. Every rock and bonsai shape (PD-067) side by side on its ground line (render-lab case `shapes`).
6. Torus edge crossing visually understandable, no false impression of an insurmountable garden wall. An acceptor bed (PD-072) shows no wrap at all: grass, one soil bed per symbol and the end flag (render-lab cases `bed-empty` and `bed-bamboo-gap`).
7. Graphical Mealy editor with at least three states/self-loop/start/stop and an active edge. For acceptors with jumps (PD-079): a jump is a dashed arrow labelled „—“, a Ja-state has a double border (baseline `graph-given-jumps`, the given automaton of „Entweder – oder ohne Sprünge“).
8. Table editor with zero, one, and five selected sensors. A written pattern (PD-081): symbol tiles with their place numbers, operator glyphs, the cursor, the lit places in yellow, and the palette (baseline `pattern-lit`, „Endet mit Lücke, Bambus“ after one step).
9. Offline mode/error status/pause/stop not conveyed only through colors.
10. Android emulator: device orientation, safe area, panning/zooming, and touch areas.

**Implementation status (M4, ADR-029/030):** cases 1–8 are implemented in `e2e/visual.spec.ts` (render lab `render-lab.html`, built only with `PANDA_RENDER_LAB=1`; baselines in `e2e/visual.spec.ts-snapshots/`); case 3 through frozen animation frames plus size and opacity checks. Case 9 is checked functionally (status, error, and the notice after a program change as text in `e2e/program.spec.ts`); the offline indicator follows with the PWA (M6). Case 10 with Android (M8, postponed). Update baselines only after visual review: `pnpm exec playwright test e2e/visual.spec.ts --update-snapshots`.

Create tests with Playwright snapshots; where possible, add semantic metadata checks for size constancy to the images. Reference boards are not pixel-perfect golden screenshots.
