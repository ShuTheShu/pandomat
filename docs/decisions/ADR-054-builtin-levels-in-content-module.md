# ADR-054: Built-in levels live in the module `content`

**Status:** Accepted (2026-11-25; delegated to the coding agent and approved by the project owner – detailed decision within PD-003, PD-008, ADR-017 and ADR-019)  
**Applies to:** Panda Garden v1

## Context
PD-008 requires a shipped learning path, PD-003/ADR-017 a reference run for every bundled level. It was open where the built-in levels live in the code and how they relate to the golden fixtures.

## Decision
- The built-in levels live in `src/content/levels/builtin-levels.json` in a new module `content` (ADR-019 amended). `content` may import only types from `core`; `state` may import `content`, `ui` may not.
- The same file is the golden fixture of the reference runs; there is no second copy under `fixtures/`.
- A level is built-in solely by its origin. A flag in the file never decides this (PD-008).

## Alternatives
No alternatives were recorded for this part.

## Consequences
- New module `content`; architecture test and ESLint rules were extended.
- Later content files (`learn-path.json`, `glossary.json`, `lessons.json`, `task-retell.json`) live in the same module.

## Evidence
Architecture test and ESLint rules for `content` (ADR-019); the reference runs (`tests/golden/reference-levels.test.ts`) use `builtin-levels.json` as their golden fixture.

## History
- Split from ADR-031 on 2026-11-26.
