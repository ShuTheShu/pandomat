# ADR-147: „Lauf finden“ writes the runs into a table

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-097). Amends [ADR-135](ADR-135-nondeterministic-acceptors.md) and [ADR-142](ADR-142-find-all-runs.md).  
**Applies to:** Pandomat v1

## Context
„Lauf finden“ (PD-079) and „Finde alle Läufe“ (PD-088) counted runs played in the debugger with „Selbst wählen“. Learners did not see that the debugger was being judged, „Alle Läufe“ showed the answer without counting, and the Lauf-Tabelle was hard to find. PD-097 asks for the runs to be written into a compact table instead, like „Mitlaufen“ (PD-085, ADR-140).

## Decision
- **Core module `core/run-entry.ts`.** A row is an answer `run-{word}-{n}` (n = 1, 2, …): the start state, then one token per step – a state id (read the next symbol), `>id` (jump), `!` („hört auf“) or `.` („Lauf endet hier“). `choiceMistake` checks a step against the program with the semantics of `runsOf`: a run stops only when its state has no rule for the next symbol and no jump left; at the end of the word it may jump on or end; it never jumps back to a state it was in since its last symbol. `rowPosition` gives the cells per column (the Lauf-Tabelle's form, several states after a jump), and finishes a row by itself when the word is read and no jump is left. `rowKey` equals `runKey` of the same run of `runsOf`.
- **When a word is done.** `wordRuns`: one finished row ending in a Ja-state, or with `all` every key of `runKeysOf` once. A finished row that does not count is named (`lastProblem`: no Ja at its end, or a row written before) and blocks „Nächster Lauf“ until „Schritt zurück“. `findRunDone` completes the level.
- **Session.** `chooseRunStep(choice)` writes a step only if it has no mistake and returns the mistake otherwise; `runStepBack` and `nextRun` change the open row. Rows are saved as `answers` at once, like every answer; the session opens on the first word not done. `foundRuns`, `playedRuns` and the debugger's part in completion are gone: a run in the debugger is never a result. The debugger is hidden until the level is done (`debuggerHidden`), as in „Mitlaufen“.
- **View.** `FindRunCard` (`ui/learn/FindRun.tsx`) shows the rows in the columns of the Lauf-Tabelle with „?“ in the next cell, and below them the choices of the open row as radio groups: „Liest …, weiter mit:“ every state, „Springt ohne Lesen nach:“ every state (levels with jumps), and „Hört auf“ or „Lauf endet hier“. Every state is offered, so the rule has to be read off the automaton. The word list and the summary count rows.
- **Validation.** `findRun` levels get the table limits of „Mitlaufen“ (`tableSize`): words of at most `FOLLOW_WORD_MAX` symbols and at most `FOLLOW_ANSWERS_MAX` rows in all (with `all`, the runs of all words), mirrored in `tools/validate_bundle.py`.
- **Formats.** No new field. `project-v1` keeps `foundRuns` for old projects; it is read by nothing and no longer written. L64, L106 and L110 get a new revision, so earlier progress on them starts over.

## Alternatives
- **Keep the debugger and mark the task in it** (a task line, „Alle Läufe“ locked until found): the debugger stays the place of the task, and the owner asked for tables.
- **One column at a time with a set per cell, as in „Mitlaufen“:** a row is one run, so a cell holds one state (and its jumps), not a set.
- **Offer only the states the automaton can reach:** the step would answer itself.

## Consequences
- `core/run-entry.ts`, `state/level-session.ts`, `state/workspace.ts`, `state/projects.ts`, `ui/learn/FindRun.tsx`, `WordList.tsx`, `LevelSummary.tsx`, `LevelStage.tsx`, `LevelPage.tsx`, `core/level.ts` and the Python mirror change; `allRunKeys` in `state/runs.ts` is removed.

## Evidence
- `src/core/run-entry.test.ts`, `src/ui/learn/FindRun.test.tsx`, `src/state/level-session.test.ts` (PD-097), `src/state/workspace.test.ts` (rows across a reload), `src/ui/learn/WordList.test.tsx`, `e2e/several-runs.spec.ts`, `python tools/validate_bundle.py`.

## History
- 2026-12-08: written with PD-097.
