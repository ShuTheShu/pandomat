# ADR-089: Tasks of an introduction and golden introductions

**Status:** Accepted (2026-11-26; wish of the project owner, implementation details by the coding agent – implements PD-031)  
**Applies to:** Panda Garden v1

## Context
Wishes of the project owner after ADR-047: when an introduction is opened in the learning book, its tasks appear below with their status. When all tasks of an introduction are done, it turns golden in the overview. Bonus tasks are not needed for that, but they appear.

## Decision
- **Tasks of an introduction** are its level and the following levels up to the next introduction (`lessonMissions`). They appear with their status at the bottom of the introduction page; bonus levels are marked.
- An introduction is **done** when all required levels among its tasks are completed (`lessonDone`). Bonus levels do not count.
- Then golden are: its entry in the learning book (ADR-088), its book station on the map (ADR-048), and a notice on its page.
- When all introductions of a chapter are done, the chapter heading in the learning book gets „Alles geschafft!“ (All done!).

## Alternatives
No alternatives were recorded.

## Consequences
New: `lessonMissions`, `lessonDone`, texts `learn.lesson*`, `lesson.missions*`.

## Evidence
- `src/state/lessons.test.ts`: tasks of an introduction including bonus levels, golden.
- E2E `e2e/lessons.spec.ts`: learning book with golden, tasks below the introduction.

## History
- Split from ADR-048 on 2026-11-26.
