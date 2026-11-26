# ADR-090: Mini-worlds in introductions

**Status:** Accepted (2026-11-26; wishes of the project owner, implementation details by the coding agent – implements PD-019)  
**Applies to:** Panda Garden v1

## Context
The owner wants small examples already in the first introductions. In the first levels there is no program yet, so the program examples of ADR-046 do not fit there.

## Decision
- A section can have a small world (`play`). In it one steers the panda with exactly the buttons of the level (ADR-045). Nothing is saved and there is no action limit.
- The task „Probier es aus“ (Try it out) checks goals in this world (`{ type: 'world', all: [...] }`, `worldTaskDone`). The goals are the same success criteria as in levels.
- Mini-worlds exist in L10 to L14. They are deliberately smaller than the level and not its solution.
- In introductions the world area is lower (20 rem) and has no object list.

## Alternatives
- **Mini-world as a program example:** rejected. In the first levels there is no program yet.

## Consequences
New: `createLessonPlay`, `worldTaskDone`, the type `LessonPlay`, texts `lesson.playLabel`, `lesson.playRegion`.

## Evidence
- `tests/golden/lessons.test.ts`: every mini-world is valid and uses only offered buttons; its task is open at the start; it is solvable with at most eight actions (breadth-first search).
- E2E `e2e/lessons.spec.ts`: the mini-world in the first introduction transfers nothing into the level.

## History
- Split from ADR-049 on 2026-11-26.
