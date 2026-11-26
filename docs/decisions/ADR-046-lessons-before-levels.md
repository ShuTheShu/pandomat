# ADR-046: Introduction pages before levels with new terms and controls

**Status:** Accepted (2026-11-26, changed twice on 2026-11-26; wishes of the project owner, implementation details by the coding agent – implements PD-016; amended by ADR-102 on 2026-11-26)  
**Applies to:** Panda Garden v1

## Context
Feedback of the project owner after ADR-045:
- New features should be introduced on a separate page with its own layout, not directly in the puzzle. „Das ist ein Lernprogramm und kein Spiel, ein bisschen Theorie tut nicht weh.“ (This is a learning program, not a game; a bit of theory doesn't hurt.)
- The demo stays in addition.
- Controls like „Zustände umbenennen“ (Rename states) or the graph view should be introduced too.

Until then new terms sat collapsed under „Neu in diesem Level“ (New in this level) in the task, and controls were not introduced at all. In the next round the owner found text on these pages that does not help (e.g. „Danach kommt das Level …“ – Then comes the level …) and asked for the page to end with three ways: demo, step-by-step guide, trying right away – and for it to be clear that help is available in the level.

## Decision
### Which levels get an introduction
- Every level of the learning path that introduces new terms (`concepts` in `learn-path.json`) or whose acceptor help stage changes (ADR-081), plus every level with an entry in `src/content/lessons.json`.
- `lessonFor(levelId)` (`state/lessons.ts`) assembles the page:
  - title and lead from `lessons.json`;
  - sections from `lessons.json`. A section has a heading, paragraphs, the terms it explains, and optionally an example and a task „Probier es aus“ (Try it out);
  - terms of the level that no section explains appear first under „Neue Begriffe“ (New terms);
  - the before/after of a new acceptor help stage moved from the task to the introduction.
- Since ADR-049 every built-in introduction has its own text.

### Own page with its own layout
- **Route:** `#/learn/<levelId>/intro` (`area: 'lesson'`), component `ui/learn/LessonPage.tsx`.
- **Reading column:** a header with „Einführung vor Level n · Kapitel“ (Introduction before level n · chapter), title, the following level and the panda; numbered sections, terms in them as definition boxes like in a book.
- **Examples** are the real editor (`ProgramPane` with `example`, without notice list and program help) in their own store that is never saved (`createLessonExample`). They offer the same sensors as the level; several views are switched with „Tabelle“/„Graph“ (Table/Graph); „Beispiel zurücksetzen“ (Reset example) restores the example.
- **„Probier es aus“** checks on the example whether the task is done (`core/lesson.ts`, `lessonTaskDone`) and then shows „Geschafft!“ (Done!). The checks of the guides (PD-013) apply here too; new are `renamed` (a state has a different name) and `view` (the example shows this view). Since ADR-049 a task can also check goals in a mini-world (ADR-090).
- To allow several tables on one page, table IDs and the start-state group have a prefix per table (`useId`).

### How the page ends
- „Wie möchtest du anfangen?“ (How do you want to start?):
  - „Erst zuschauen: Vorführung“ (First watch: demo) – where the level has a guide (ADR-086);
  - „Schritt für Schritt mit Anleitung“ (Step by step with a guide) – opens the level with „Ich komme gar nicht weiter“ (I'm completely stuck, ADR-047); only for on-request guides;
  - „Ich probiere es gleich selbst“ (I'll try it right away).
- Guide levels offer „Los geht's mit der Anleitung“ (Let's go with the guide) instead of the last two. Levels without a guide offer only „Ich probiere es gleich selbst“.
- *Amended by ADR-102:* guide levels offer „Ich probiere es gleich selbst“ as well (it opens the level with the guide hidden), and a note says that demo and guide are optional and that one builds the program oneself after the demo.
- Below: in the level the button „Hilfe“ (Help) helps at any time.

### When the introduction appears
- Links into a level lead to the introduction as long as it has not been seen and the level has not been started (`levelEntryRoute`, hook `useLevelEntryHref`): „Weiter mit …“ (Continue with …) in the dialog „Super, geschafft!“ (ADR-085) and in the summary, and the bonus-level branches.
- On the path map the introduction is its own book station; the level station leads directly into the level (ADR-048).
- It counts as seen as soon as it was opened; this is stored per profile like the other help flags (PD-014).
- A direct address of a level opens the level itself.
- The level's task shows „Einführung noch einmal ansehen“ (View introduction again) and, for levels with a guide, „Vorführung ansehen“ (Watch demo).
- „Level neu beginnen“ (Restart level) and „Lernpfad zurücksetzen“ (Reset learning path) show the introduction first again.

## Alternatives
- **Introduction as a dialog or collapsed area in the level:** rejected. The owner explicitly wants a page of its own; a dialog leaves no room for examples.
- **Pictures or rebuilt tables instead of real examples:** rejected. Rebuilds go stale with every UI change, and one could not try anything.
- **Redirect when opening the level instead of changed links:** rejected. Direct addresses, the back button and existing tests would be redirected surprisingly.
- **Introduction as its own station on the path map:** rejected on this date because the map would become twice as long and progress counts levels, not pages; ADR-048 later added book stations without numbers that do not count as levels.

## Consequences
- New: `core/lesson.ts`, `content/lessons.json`/`.ts`, `state/lessons.ts`, `ui/learn/LessonPage.tsx`, `ui/styles/lesson.css`, the route `lesson`, texts `lesson.*` and `lesson.exit.*`; with ADR-048 the texts `lesson.newTerms` and `lesson.newStage` (text `lesson.defaultTitle` removed).
- Removed: the collapsed area „Neu in diesem Level“ in the task and the text `learn.newConcepts`; with the three ways also „Danach kommt das Level …“, the fallback lead „Bevor es losgeht: Das ist neu.“ (Before we start: this is new.) and the texts `lesson.forLevel`, `lesson.defaultLead`, `lesson.start`, `lesson.watchDemo`.
- Golden test `tests/golden/lessons.test.ts`: every term of a level appears exactly once on its introduction; examples are valid, use only offered sensors and do not solve the level; every task is open at the start and solvable in the example; renaming and graph view are introduced.
- The introduction texts are part of the readability check of the learning path (ADR-075).
- E2E: `levels.spec.ts` goes through the introduction via the path map when it appears. Since this change axe no longer runs in Firefox (decision of the project owner, `docs/testing/accessibility-audit.md`); the shared helper is `axeViolations` in `e2e/support.ts`.

## Evidence
- `src/core/lesson.test.ts`: `renamed`, `view` and the adopted program checks.
- `src/state/lessons.test.ts`: introduction first, then directly; started levels directly; both resets; route; example with „Beispiel zurücksetzen“ and the level's sensors.
- `tests/golden/lessons.test.ts`, `tests/golden/learn-path.test.ts` (readability).
- `e2e/lessons.spec.ts` in all six projects: introduction first, task „Probier es aus“, then the level; the second time directly into the level, the way back via the task; renaming, adding a state, resetting the example; switching to the graph; demo with step text at the pointer; three ways out of the introduction; axe (except Firefox) and no horizontal overflow, measured at the visible width.

## History
- **2026-11-26 (this record):** page ended with „Los geht's: ‹Level›“ (Let's go: ‹level›) and, where the level had a guide, „Erst die Vorführung ansehen“ (Watch the demo first), plus the line „Danach kommt das Level …“. Without an entry in `lessons.json` the page was titled „Neu in diesem Level“.
- **2026-11-26 (ADR-047):** three ways out and the hint to „Hilfe“; useless text removed.
- **2026-11-26 (ADR-048):** introductions become book stations on the map; the level station leads directly into the level; fallback titles „Neu: ‹Begriffe›“ (New: ‹terms›) or „Neue Hilfestufe“ (New help stage) instead of „Neu in diesem Level“.
- Merged on 2026-11-26: three ways from ADR-047, routing and titles from ADR-048. Split out on 2026-11-26: step text at the control instead of „Hier!“ (Here!) → ADR-041.
- **2026-11-26 (ADR-102):** „Ich probiere es gleich selbst“ in every introduction, also before guide levels; note that demo and guide are optional (tester feedback #5, #15).
