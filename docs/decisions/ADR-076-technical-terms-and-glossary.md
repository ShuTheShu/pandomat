# ADR-076: Technical terms stay and are explained in a glossary

**Status:** Accepted (2026-11-26; decision of the project owner, implementation details by the coding agent)  
**Applies to:** Panda Garden v1

## Context
Words like „Zustand“ (state), „Sensor“ or „Bedingung“ (condition) are hard for children. The M6.5 brief decided: **technical terms stay** and are explained.

## Decision
- `src/content/glossary.json`: 20 technical terms (M6.5) with a child-friendly explanation; since ADR-045 also one term per sensor.
- A level introduces its new terms (`concepts` in `learn-path.json`). Since ADR-046 they are shown on the introduction page before the level; at first (M6.5) they were a collapsible line „Neu: Sensor, Bedingung, …“ (New: sensor, condition, …) in the task, collapsed so that the world stayed visible.
- The help shows the whole glossary.

## Alternatives
- **Replace technical terms with children's words:** rejected by the project owner.
- **Concept box always open:** pushed the world out of the first screen on phones (E2E test).

## Consequences
New files `glossary.json`/`.ts` in `src/content`.

## Evidence
`tests/golden/learn-path.test.ts` (terms); `tests/golden/lessons.test.ts` (every term of a level appears exactly once on its introduction).

## History
- Split from ADR-035 on 2026-11-26.
