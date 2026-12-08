# ADR-140: „Mitlaufen“ as a task type, and the Lauf-Tabelle for every acceptor

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decisions PD-085 and PD-086). Amends [ADR-135](ADR-135-nondeterministic-acceptors.md) and [ADR-138](ADR-138-state-table-task.md).  
**Applies to:** Pandomat v1

## Context
PD-085 replaces the question levels L66–L68 („Was passiert?“ with `statesAfter` questions) by a task where the learner fills in the Lauf-Tabelle (table of runs) of a given acceptor, one column per symbol. PD-086 gives every acceptor that table in the debugger and lets it show the whole word at once. The engine already has the set semantics (`src/core/nfa.ts`, ADR-135), and each acceptor step reads exactly one symbol, so a step is a column. The task needs stored answers, a rule for which column is open, mistakes that name a rule, and a debugger that follows the learner without giving the answer away.

## Decision
- **One definition of the columns.** `src/core/follow-run.ts`: `followColumns(program, word)` returns the sets of states per column (column 0 is the start set with the jump closure, `startSet`; column *n* is `readSymbol` of column *n*−1). It stops after the first empty set, since nothing more is read. It also returns the verdict `nfaVerdict`. The same functions serve one next state per symbol (sets of one state) and several.
- **Answers.** The learner's columns are stored in the project's `answers` like the cells of the „Zustandstabelle“ (ADR-138): id `f-{wordId}-{column}` with a set (ids joined by „,“, `-` for no state), and `f-{wordId}-end` with `accept` or `reject`. A word has at most `FOLLOW_WORD_MAX = 8` symbols and a level at most `FOLLOW_ANSWERS_MAX = 48` cells (columns plus ends), well below the 64 answers of a project.
- **The open column.** The session keeps `followChecked`, the answers at the last „Prüfen“ (`checkFollow`). `followProgress(columns, wordId, checked)` counts the right columns from the left; the first wrong or missing one is open, and the end opens after the last column. A word is done when its end is right; `followDone(level, checked)` when every word is. When the level is opened again, stored answers count as checked. `toggleFollowState` edits the open cell (one state with one next state per symbol, a set otherwise, „Kein Zustand“ alone); a tap on a state in the graph calls it.
- **Mistakes.** `setMistakes(program, from, symbol, answer)` lists missing states (with the state and rule that reaches them, or the jump), then states that are too much, either because their run is over („hat bei Lücke keine Regel“) or because no rule leads there. `endMistake` names a Ja-state in the set or says there is none. `src/ui/learn/mistake-texts.ts` turns the first mistake into one sentence. The „Zustandstabelle“ uses the same texts.
- **Hint arrows.** `followHintIds(level, wordId, checked)` returns the rules (and jumps) that leave the last right column with the next symbol. „Zeig mir die Pfeile“ sets `followHint` for the open column; `ProgramPane` passes `hintIds` and `pick` to the graph (`ActiveMarks`), which draws those arrows with the class `is-hint`. These are not the `choice` arrows of „Selbst wählen“: a click on them does not step the run.
- **The debugger follows.** The simulation store gets `seek(step)`. It pauses a playing run, jumps back through the history, or steps forward without animation until the step or the end of the run. When a column is confirmed or a word is chosen, the session seeks to the last right column, so the graph and the panda show where the runs are. `debuggerHidden` is true for „Mitlaufen“ until `followDone`; the own word stays hidden until then.
- **Task format.** `level-v1` gets the task `{ type: 'followRun', program, showRuns? }`. Validation (`TASK_SPEC_MISMATCH`) requires an acceptor level without the start view „Selbst wählen“ (part `mode`), `showRuns` only with `nondeterminism` (part `showRuns`), the given-program checks of `findRun`, words whose `expected` is the program's verdict (part `words`), and the size limits (part `tableSize`). Golden cases `LVL-FOLLOW-*` cover them in TypeScript and Python.
- **Own levels.** `setTaskChoice(level, 'followRun', program)` keeps the program of an earlier `findRun`, `stateTable`, `followRun` or `predict` task and drops a start view. `withFollowVerdicts` recomputes every word's verdict after `setTaskProgram`, `addWord` and `addWordsUpTo`; `setWordExpected` does nothing; `setShowRuns` sets the option only with nondeterminism, and `setNondeterminism(undefined)` drops it.
- **The Lauf-Tabelle for every acceptor (PD-086).** `RunsControls` is shown for every acceptor run; the view switch and the choices only with `severalRuns`. `RunTable` treats a run without `runView` as one row in „Alle Läufe“ without the row „Zustände“. „Ganzer Lauf“ (state of `RunsControls`, not stored) shows `allRuns` for the whole word and marks the current column (`is-current`, `aria-current="step"`). The headings become buttons that call `seek`. „Selbst wählen“ has no whole run, since its rows are the runs tried.
- **Python reference.** `tools/validate_bundle.py` mirrors the validation and counts the follow-along levels.

## Alternatives
- **Keep the questions and add a notepad:** the owner's point was that the levels need paper at all; a table that keeps each answer on screen removes the need.
- **Fill in every column, then check once:** one early mistake would make every later column wrong, and the learner could not tell where it started. One open column shows each step's result before the next.
- **Let the debugger run freely beside the task:** its Lauf-Tabelle and log would show every answer.
- **A separate table component for the task:** the same `<table>` layout as the debugger's Lauf-Tabelle (classes `run-table`, `follow-table`) is what the owner asked for and makes the debugger's table familiar later.
- **Store „Ganzer Lauf“ in settings:** a view toggle for one look at the table; it resets with the debugger, like the table toggle.

## Consequences
- New files `src/core/follow-run.ts`, `src/ui/learn/FollowRun.tsx` (`FollowRunCard`) and `src/ui/learn/mistake-texts.ts`. `LevelStage` shows the card, `WordList`, `LevelSummary`, `HelpPanel` („Wie laufe ich mit?“), `StartBanner`, `TaskEditor` and `WordsEditor` know the task.
- `LevelTask` grows; `level-v1` changes compatibly (a new task). `project-v1` only gets a new description.
- L66 (revision 2), L67 (revision 3) and L68 (revision 2) change their task.

## Evidence
- `src/core/follow-run.test.ts`: columns, the empty set, progress, mistakes, the open cell, toggling and the hint arrows.
- `fixtures/golden/task-cases.json`: `LVL-FOLLOW-RUN`, `-ONE-RUN`, `-VERDICT`, `-SHOW-RUNS`, `-CHOOSE`, `-TOO-LONG`, in TypeScript and Python.
- `src/core/level-commands.test.ts`, `src/state/level-session.test.ts` („Mitlaufen“), `src/state/simulation-runs.test.ts` (`seek`).
- `src/ui/learn/FollowRun.test.tsx`, `StateTable.test.tsx`, `LevelSummary.test.tsx`, `HelpPanel.test.tsx`, `src/ui/program/ProgramGraph.test.tsx`, `src/ui/simulation/DebuggerPanel.test.tsx` (one row, „Ganzer Lauf“, a column heading goes to its step), `src/ui/create/TaskEditor.test.tsx`, `WordsEditor.test.tsx`.
- `tests/golden/reference-levels.test.ts`: every built-in „Mitlaufen“ level is completed by the right answers, and not with a wrong end.
- `e2e/several-runs.spec.ts`: L67 with a mistake to the completion dialog, then „Ganzer Lauf“ in the debugger, with axe in every project.

## History
- 2026-12-08: written with PD-085 and PD-086.
- 2026-12-08: `withFollowVerdicts` became `withDerivedVerdicts` with ADR-142, which also derives the verdicts of „Finde alle Läufe“.
