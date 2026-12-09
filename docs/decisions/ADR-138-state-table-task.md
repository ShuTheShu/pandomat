# ADR-138: The state table as a task type, and as a view of the automaton to convert

**Status:** Accepted (2026-12-07; coding agent, on the project owner's decision PD-083). Amends [ADR-135](ADR-135-nondeterministic-acceptors.md).  
**Applies to:** Pandomat v1

## Context
PD-083 splits the first conversion of path 3 in two. First the learner fills in the state table of an NFA (the subset construction, by hand), then builds the DFA from the finished table shown beside the task. The table needs a fixed row order that does not depend on the order of filling in, answers that can be stored like the answers of „Was passiert?“, and a rule for when a new row appears. The engine already has the set semantics (`src/core/nfa.ts`, ADR-135); nothing in the simulation changes.

## Decision
- **One definition of the table.** `src/core/state-table.ts`: `stateTable(program, alphabet)` lists the sets reachable from the start set (`startSet`, with the jump closure). The start set is row 0; each new set follows in the order of the rows and of the alphabet that first reach it (breadth first). Every row has, per symbol, the row reached by `readSymbol`, and `accepting` (a Ja-state is in the set, `setVerdict`). Sets are ids in program order; the empty set is a row too. More than `STATE_TABLE_ROWS_MAX = 8` rows: `undefined` (too big to fill in by hand on a phone). Rows are named by `rowName` (state names joined by „+“, the empty set „Kein Zustand“), the names the learner then gives the states in L74.
- **Answers.** The learner's table is stored in the existing `answers` of the level project, one entry per cell. The id of a cell is `r{row}-{symbol}`, and its answer is a set in the format of the `statesAfter` question (ids joined by „,“, `-` for no state). The Ja column is `r{row}-end`, with `accept` or `reject`. An empty answer counts as not answered. `project-v1` raises `answers` from at most 10 to at most 64 entries (8 rows × (2 symbols + end) = 24 today; two kinds of bamboo give 32).
- **Rows appear on a right cell.** The session keeps `tableChecked`, the answers at the last „Prüfen“ (`checkTable`). `tableProgress(table, checked)` returns the rows shown, the cells that are right, and whether the table is complete. Row 0 is always shown; a right cell shows the row it reaches; repeat until nothing changes. The table is complete when every row is shown and every cell of every row is right; then the level is completed. A cell is marked only while its answer is still the one checked. When the level is opened again, the stored answers count as checked.
- **Task format.** `level-v1` gets the task `{ type: 'stateTable', program }`. Validation (`TASK_SPEC_MISMATCH`) requires an acceptor level with `nondeterminism` (part `mode`), no example words (part `words`), the given-program checks of `findRun`, and a table of at most eight rows (part `tableSize`). `NO_MAIN_TEST_CASE` does not apply (there are no words). The learner tries their own word on the bed instead: the session selects the own-word case, as in „Gleich oder verschieden?“.
- **The table beside a conversion.** `acceptor.givenTable?: true` shows `acceptor.given` first as its read-only table („Zustandstabelle“, `StateTableView`), then „Tabelle“ and „Graph“ of the automaton. Without `given`, or if the table is too big, it is `TASK_SPEC_MISMATCH` part `givenTable`. Removing `given` removes `givenTable`.
- **Own levels.** `setTaskChoice(level, 'stateTable', program)` sets `nextStates` if the level had no nondeterminism, „Ohne Falle“, and no words. It takes the program of an earlier `findRun`, `predict` or `stateTable` task. `setTaskProgram` replaces the program of `findRun` and `stateTable` (both now have a program picker; before, `findRun` had none and kept the program it was created with). `setNondeterminism` cannot go back to one next state per symbol. `setGivenTable` sets or clears the view. The word editor hides the example words for a state table.
- **Python reference.** `tools/validate_bundle.py` builds the same table on its own, applies the same validation, and checks every state table of the built-in levels: as a DFA it says the same as the NFA on every word up to length 6.

## Alternatives
- **Fill in a fixed table with every row shown from the start:** the number of rows would give the answer away, and the learner would not see why a row is needed.
- **The learner adds rows by hand:** a new task (finding the new sets) that PD-083 does not want yet; it also needs a row editor on phones. „Zeilen automatisch“ was the owner's choice.
- **A new answer store for tables:** the project already stores answers per level revision; a cell id is enough.
- **Check every cell while typing:** no „Prüfen“ step, but a cell would turn green before the learner thinks the row is finished, and rows would jump in while ticking boxes.
- **Showing the table in L74 only as a picture in the lesson:** the table belongs beside the task while building, on phones too, like the automaton to convert (ADR-135).

## Consequences
- New files `src/core/state-table.ts` and `src/ui/learn/StateTable.tsx` (`StateTableCard`, `StateTableView`); `LevelStage` shows the card before the word list, `GivenAutomaton` gets the third view, `LevelSummary` counts the table as one answer.
- `LevelTask` and `AcceptorSpec` grow; `level-v1` and `project-v1` change compatibly (new optional fields, a higher limit).
- L74 becomes revision 2 (new description, guide and hints); its reference automaton is unchanged.

## Evidence
- `src/core/state-table.test.ts`: row order, the table read as a DFA against the NFA, the empty set and jumps, the size limit, rows appearing and completion.
- `fixtures/golden/task-cases.json`: `LVL-STATE-TABLE`, `LVL-STATE-TABLE-WORDS`, `LVL-STATE-TABLE-WITHOUT-NFA`, `LVL-GIVEN-TABLE-WITHOUT-GIVEN`, in TypeScript and Python.
- `src/core/level-commands.test.ts`, `src/state/level-session.test.ts`: the commands and `checkTable` (rows, completion, answers kept).
- `src/ui/learn/StateTable.test.tsx`, `GivenAutomaton.test.tsx`, `LevelSummary.test.tsx`, `src/ui/create/TaskEditor.test.tsx`, `WordsEditor.test.tsx`.
- `e2e/several-runs.spec.ts`: the whole table of L102 to the completion dialog, and L74 with the table beside the task fitting a phone, with axe in every project; `e2e/phone-layout.spec.ts` on the iPhone.

## History
- 2026-12-07: written with PD-083.
- 2026-12-08: amended by [ADR-141](ADR-141-state-table-of-a-dfa.md) (PD-087): the table also for automata with one next state per symbol; `nondeterminism` is no longer required.
- 2026-12-08: amended by [ADR-140](ADR-140-follow-run-task.md) (PD-085): a wrong cell names its first mistake with the rule (`setMistakes`, `endMistake`) instead of only what to look at.
- 2026-12-08: amended by [ADR-148](ADR-148-jump-table.md) (PD-098): `table: 'jumps'` and `givenTable: 'jumps'`, the „Sprungtabelle“ with one row per state.
