# ADR-148: The „Sprungtabelle“ as a form of the state table task

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-098). Amends [ADR-138](ADR-138-state-table-task.md).  
**Applies to:** Pandomat v1

## Context
Removing a jump („Ohne Sprünge“, L83) asked the learner to work out, while building, which rules each state takes over from the states it jumps to. PD-098 puts a table before it: one row per state, what the state reaches without reading, where the rules of those states lead, and Ja. The state table (PD-083, ADR-138) has one row per reachable set of states and new rows appear on „Prüfen“; the jump table has a fixed row per state, an extra column of states, and its symbol columns stop before the jumps after reading.

## Decision
- **A form of the existing task.** `stateTable` gets an optional `table: 'jumps'`; `acceptor.givenTable` may be `'jumps'` as well as `true`. No new task type: completion, saved answers (`tableChecked`), the summary and the level editor's task choice stay those of the state table.
- **Core (`core/state-table.ts`).** `jumpTable(program, alphabet)` gives one row per state in program order: `reach` (the jump closure of the state, itself included), `next` per symbol (the targets of the reading rules of `reach`, in program order, without a closure after reading) and `accepting` (a Ja-state in `reach`); `undefined` beyond `STATE_TABLE_ROWS_MAX` states. Answer ids are those of the state table plus `r{row}-reach`. `jumpTableProgress` shows every row from the start and is complete when every cell is right. `taskTable(level)` and `taskTableProgress` choose the form, so the session and the summary do not ask which one it is. `jumpCellMistakes` names the first mistake of a cell: the state itself missing, a jump target missing, a state not reachable, a rule target missing, a state reached only by a jump after reading, or a state no rule leads to.
- **View.** `JumpTableCard` (`ui/learn/JumpTable.tsx`) shows every row as a group: „Von A ohne Lesen erreichbar“ (checkboxes, no „Kein Zustand“), one cell per symbol (with „Kein Zustand“), and „Endet das Wort in A: Ja oder Nein?“. `JumpTableView` is the read-only table beside a build task. `LevelStage` and `GivenAutomaton` pick the form; the help panel has its own topic „Wie fülle ich die Sprungtabelle aus?“.
- **Validation.** `table: 'jumps'` needs `nondeterminism: 'jumps'` and a program with a jump (`TASK_SPEC_MISMATCH`, part `table`); `givenTable: 'jumps'` needs a given automaton with a jump. `tools/validate_bundle.py` mirrors both and checks that the table, read as an automaton without jumps, says what the program says on every word up to length 6.
- **Level editor.** `setJumpTable` and `setGivenTable(level, 'jumps')`; the form is dropped when the program or the level loses its jumps.

## Alternatives
- **A new task type `jumpTable`:** would duplicate the session, summary, saved answers and editor paths of `stateTable` for a table that differs only in its rows and one column.
- **Close the symbol columns under jumps, as the state table does:** then the cells are no longer the rules of the state without jumps, and the table would not lead to L83's automaton.
- **Rows appear on „Prüfen“, as in the state table:** every state is a row anyway; showing them all keeps the task to filling in.

## Consequences
- `core/types.ts`, `core/state-table.ts`, `core/level.ts`, `core/level-commands.ts`, `state/level-session.ts`, `ui/learn/JumpTable.tsx`, `StateTable.tsx`, `GivenAutomaton.tsx`, `LevelStage.tsx`, `LevelSummary.tsx`, `HelpPanel.tsx`, `mistake-texts.ts`, `ui/create/TaskEditor.tsx`, `fixtures/schemas/level-v1.schema.json` and `tools/validate_bundle.py` change.

## Evidence
- `src/core/state-table.test.ts` (Sprungtabelle), `src/core/level-commands.test.ts` (PD-098), `src/ui/learn/JumpTable.test.tsx`, `src/ui/learn/GivenAutomaton.test.tsx`, `src/ui/create/TaskEditor.test.tsx`, `src/ui/learn/HelpPanel.test.tsx`, `e2e/several-runs.spec.ts`, `python tools/validate_bundle.py`.

## History
- 2026-12-08: written with PD-098.
