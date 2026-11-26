# ADR-052: Visual regression with reviewed, platform-specific pixel baselines

**Status:** Accepted (2026-11-25, extended 2026-11-25 and 2026-11-26; delegated to the coding agent and approved by the project owner)  
**Applies to:** Panda Garden v1

## Context
Sprite sizes, the blossom overlay and the panda's directions must not change unnoticed (AGENTS.md, visual guidelines). Pixel screenshots differ between operating systems, and a new baseline is only worth something if a person has looked at it.

## Decision
- **Render lab:** a test-only page `render-lab.html` is built only with `PANDA_RENDER_LAB=1` and is never part of the shipped build.
- **What is compared:** fixture worlds only in Chromium desktop; editor screenshots in Chromium desktop, tablet and phone. In addition the test checks the actually drawn sprite sizes (blossom equally large in all contexts, panda equally large in all directions).
- **Platform-specific baselines:** baselines are recorded on Windows (file names with `win32`, `*-win32.png`), because that is where they were created and reviewed.
- **Fixed budget:** render-lab and animation images use a fixed budget of 60 pixels instead of 1 % of the image area, because the old value had not noticed the new panda graphics (ADR-068).
- **CI:** the pixel comparisons carry the tag `@pixels` and run only in the Windows job `e2e-windows` (ADR-036). If the GitHub runner differs, the baselines are recorded there once, reviewed and committed deliberately. Linux baselines are never created unreviewed.
- New baselines are written only after visual review (`pnpm exec playwright test e2e/visual.spec.ts --update-snapshots`).

## Alternatives
- Generate pixel baselines on Linux in CI: new baselines would appear without review (against "claims only with evidence").
- Remove pixel comparisons from CI entirely: visual regression would only be protected locally.
- Percentage budget (1 % of the image area): missed the redrawn panda.

## Consequences
- `e2e/visual.spec.ts` marks the pixel comparisons with `@pixels`.
- Every intended visual change ends with renewed, reviewed baselines in the same commit (e.g. `table-0-1-5-sensors` after the table lost text, ADR-047).

## Evidence
`e2e/visual.spec.ts` (13 baselines in M3, later extended for graph, table with 0/1/5 sensors, panda and animation images); CI job `e2e-windows` in `.github/workflows/web.yml`.

## History
- Visual-regression part of ADR-029 (2026-11-25), pixel budget from ADR-034 (2026-11-25), CI handling from ADR-036 (2026-11-26). Merged into this record on 2026-11-26.
