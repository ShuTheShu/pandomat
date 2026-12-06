# ADR-134: Two learning paths in `learn-path.json`, numbered and ended per path

**Status:** Accepted (2026-12-06; coding agent, on the project owner's decision PD-078)  
**Applies to:** Pandomat v1

## Context
PD-078 splits the one learning path (63 levels in 10 chapters, ADR-035) into two paths: Pfad 1 „Panda-Programme“ (chapters 1–7) and Pfad 2 „Panda-Profi“ (chapters 8–10). Each path numbers its chapters and levels from 1, has its own map, its own progress and a clear ending; both are open from the start. Several rules read the path **in order across chapters** and must keep doing so across both paths: the sensors and actions a level offers (`sensorsAvailableAt`, `actionsAvailableAt`, ADR-045, ADR-049), the views of acceptor rules (`ruleViewsAt`, ADR-133), the level rule of the acceptor level before (`previousAcceptorTrap`), the introductions and the book (`lessonFor`, `lessonMissions`, ADR-048). Path 2 builds on what path 1 introduced.

## Decision
- **Content format.** `src/content/learn-path.json` gets `paths: [{ id, title, intro, chapters: [chapterId], done: { title, text } }]` next to the unchanged `chapters`. Ids are `pfad-1` and `pfad-2`; `title`, `intro` and `done` are display texts with English overlays (ADR-128). `buildPaths` in `src/content/learn-path.ts` resolves the chapter ids and throws when the paths do not take every chapter exactly once and in order.
- **Two views of the same order.** `LEARN_PATH` stays the flat list of every chapter, so every rule above reads across both paths unchanged. `LEARN_PATHS` is the list of paths with their chapters.
- **Numbering per path.** `pathEntries()` adds `pathId`, `pathNumber` and `chapterNumber` to each entry and restarts the level number and the branch point at each path. `pathOf(levelId)` and `levelsOfPath(path, main?)` are new helpers.
- **A path ends.** `nextMainLevel` only looks within the path of the level, so „Weiter mit …“ never crosses into the next path. `LevelCompleteDialog` shows `PathFinished` when the level just completed is a main level and every main level of its path is completed: the `done` texts of the path, its facts, a note on the next path while that is not started (no link into it), a line about open „Knobel“ levels and „Zur Startseite“ as the focused way on.
- **One suggestion.** `suggestion()` (ADR-121) keeps its rule – the first open main level in the flat order – and also returns the path, its number and the chapter number within the path. `pathProgress(levels, progress)` in `src/ui/learn/suggestion.ts` counts each path (done and total including „Knobel“ levels, `complete` when every main level is done, `started` when any level has progress) for the path cards, the start page and the dialog. `ContinueButton` says „Pfad n beginnen: „…““ when the suggested level opens a path that is not started yet.
- **The chosen path is not stored.** `LevelListPage` keeps the path chosen on a card in a module variable for as long as the app is open; without a choice the map shows the path of the suggestion. `PathMap` takes the path as a prop and computes the layout per path once.
- **Learning book.** `BookPage` groups `lessonBook()` by path: one `h2` per path, chapters as `h3`, entries numbered per path.
- No new store, no new stored field, no change to progress, files or levels; „Lernpfad zurücksetzen“ resets both paths because it already resets everything learned.

## Alternatives
- **Nest the chapters inside the paths** (`paths: [{ …, chapters: [Chapter] }]`): cleaner to read, but every rule that reads the path in order would need to flatten it again, and the English overlay paths of all chapter texts would change (`chapters/<id>/…` → `paths/<id>/chapters/<id>/…`). Chapter ids in the paths keep the overlay and the rules as they are.
- **A path field on each chapter:** the order of the paths and their texts would have no place of their own, and a chapter without the field would fall out silently.
- **Store the chosen path** in the profile: a learner who chose path 2 once would keep landing there; the panda's path is the better default, and a choice for the visit is enough (PD-078).
- **Number the levels 1–53 across both paths:** rejected by the owner (PD-078, numbering per path).

## Consequences
- `pathEntries`, `nextMainLevel`, `branchesOf` and `pathEntry` take `readonly LearnPath[]` instead of chapters (tests build small paths).
- The path map, the level page („Aufgabe · Pfad 2 · Level n“), the introduction („Einführung vor Level n in Pfad 2“), the start page and the book read the per-path numbers; path 1 keeps the short labels.
- `tools/capture-screenshots.mjs` reads the flat `chapters` as before; the map screenshot shows path 1.

## Evidence
- `tests/golden/learn-path.test.ts` („two learning paths (PD-078)“): the cut before „Eine Aktion pro Regel“, 36 and 17 main levels, every chapter and every built-in level exactly once across both paths, numbering from 1 per path, „Weiter mit“ ending with each path, branch points restarting per path, `buildPaths` rejecting missing, repeated or reordered chapters.
- `src/ui/learn/LevelListPage.test.tsx`: the cards (pressed state, „Am besten nach Pfad 1“, „Geschafft ✓“), the map of the chosen path numbered from 1, the choice kept while the app is open, path 2 shown after path 1.
- `src/ui/learn/LevelCompleteDialog.test.tsx`: the end of path 1 with the note on path 2 and no link into it, „Zur Startseite“ focused; no note once path 2 is started; the end of path 2.
- `src/ui/ContinueButton.test.tsx`, `src/ui/HomePage.test.tsx`, `src/ui/learn/BookPage.test.tsx`, `LessonPage.test.tsx`, `LevelPage.test.tsx`: „Pfad 2 beginnen“, the way back to path 1, the start page list, the two book parts, the labels in path 2.
- `e2e/levels.spec.ts`: both maps with their station counts and axe on each.

## History
- 2026-12-06: written with PD-078 after the concept `docs/concepts/two-learning-paths.md`.
