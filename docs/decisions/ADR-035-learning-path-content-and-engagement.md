# ADR-035: The learning path is data, with optional branches

**Status:** Accepted (2026-11-26; requirements of the project owner on 2026-11-26, implementation details by the coding agent; extends PD-008 and ADR-031; amended by ADR-102 on 2026-11-26)  
**Applies to:** Pandomat v1

## Context
The app targets children aged 10 and up. For milestone M6.5 the project owner required, among other things: children must be able to complete the learning path **alone**; the learning path is shown **as a path**, and levels can later be added or removed without laborious graphics changes; **optional, harder levels** using the learned techniques branch off the main path. All further details were left to the coding agent ("triff sinnvolle Entscheidungen" – make sensible decisions).

## Decision
- `src/content/learn-path.json` orders the built-in levels into **chapters** (`id`, `title`, `intro`, `levels`).
  - Each entry has `levelId`, optionally `optional: true` (bonus puzzle level, „Knobel-Level“) and `concepts` (glossary terms the level introduces; since ADR-045 also sensors, since ADR-049 `actions`).
  - An optional level branches off the preceding main level of its chapter. Every chapter starts with a main level.
- The order in `builtin-levels.json` equals the learning path (test).
- Main levels are numbered consecutively; bonus levels have no number.
- „Weiter mit …“ (Continue with …) leads to the next main level. After a main level with a branch, the completion also offers „Knobel-Level: …“ (Bonus level: …).
- *Amended by ADR-102:* the dialog „Super, geschafft!“ offers the branch too, as an optional box „Abzweigung zum Knobeln“ below the main path; and the task stands above the world on every screen (the narrow order „panda's line, world, task“ recorded in `ui-and-interactions.md` is reversed).
- All levels stay open at all times (PD-008); one station is marked "recommended next", namely the first main level that is not completed.

## Alternatives
No alternatives were recorded for the data format; the hand-drawn map was rejected in ADR-071.

## Consequences
- New files `learn-path.json`/`.ts` in `src/content`; the UI reads them via `src/state/learn-path.ts` (module boundaries ADR-019).
- The map (ADR-071), introduction stations (ADR-048), the learning book (ADR-088) and the step-by-step introduction of sensors and actions (ADR-045) are all computed from this file.
- Existing progress stays valid: the nine levels that existed before keep their IDs, worlds and revision 1.

## Evidence
`tests/golden/learn-path.test.ts` (structure, terms, difficulty 0 only for direct-control levels, hints and panda sentence, readability).

## History
- Recorded 2026-11-26 as "Learning path, content and game feel", which bundled the whole M6.5 brief.
- Split on 2026-11-26: map → ADR-071; direct-control levels → ADR-072; optional fields in schema version 1 → ADR-073; content of the learning path and difficulty scale → ADR-074; readability rules → ADR-075; technical terms and glossary → ADR-076; game feel without rewards → ADR-077; the tour moving to the first program level → ADR-059; direct control hidden in program levels → ADR-058; small-screen layout → `ui-and-interactions.md`.
- **2026-11-26 (ADR-102):** the completion dialog suggests branching bonus levels as optional and harder, below the main path; the task card stands above the world on narrow screens too (tester feedback #16, #21).
- **2026-12-08 (ADR-144, PD-090):** a chapter may have a `recap` („Das kannst du jetzt“), shown in the completion dialog of its last main level and in the Lernbuch.
