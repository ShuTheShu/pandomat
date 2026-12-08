# ADR-141: The state table also for automata with one next state per symbol

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-087). Amends [ADR-138](ADR-138-state-table-task.md).  
**Applies to:** Pandomat v1

## Context
ADR-138 made the „Zustandstabelle“ a task for nondeterministic acceptors only. PD-087 introduces the table at the start of path 3, before several runs, with an automaton the learner knows. `stateTable` (`src/core/state-table.ts`) already works for any acceptor: with one next state per symbol every reachable set has at most one state.

## Decision
- **Validation.** The task `stateTable` no longer needs `acceptor.nondeterminism` (part `mode` only checks the acceptor mode). The program must still run in the level's context (`givenProgramErrors`), so an automaton with several next states or jumps still needs them. The golden case `LVL-STATE-TABLE-WITHOUT-NFA` keeps its error for that reason; `LVL-STATE-TABLE-DFA` is valid. The Python mirror follows.
- **One kind of table, two ways to show it.** `singleTable(table)` is true when every row has at most one state. The card and the read-only view use it: radio buttons per cell (`setAnswer([id])`, „Kein Zustand“ as `-`), and texts that speak of states instead of sets (`stateTable.*Single`, `levelHelp.stateTable.*Single`). The answers keep the format of ADR-138, so nothing changes in storage. A row with one state names a wrong end „A ist kein Ja-Zustand. Also Nein.“ (`mistake.endNoOne`), also in „Mitlaufen“.
- **Own levels.** `needsSeveralRuns(program)` (`src/core/nfa.ts`: a jump, or two reading rules of one state for one symbol) decides what `setTaskChoice(level, 'stateTable', program)` does. With it, the level gets several next states and „Ohne Falle“ as before; without it, the level keeps its kind and level rule. `setNondeterminism(undefined)` and the word editor's „Ein Folgezustand je Zeichen“ stay blocked only for a table of such a program.

## Alternatives
- **A separate task type for the table of a DFA:** the same rows, cells, answers and checking; only the input and the words differ.
- **Decide by the level's `nondeterminism` instead of the table:** an NFA level whose reachable sets all have one state would show checkboxes for answers that are always one state; the table itself is what the learner fills in.

## Consequences
- `level.ts`, `level-commands.ts`, `StateTable.tsx`, `HelpPanel.tsx`, `WordsEditor.tsx` and `tools/validate_bundle.py` change; no schema change.

## Evidence
- `fixtures/golden/task-cases.json`: `LVL-STATE-TABLE-DFA`, in TypeScript and Python.
- `src/core/level-commands.test.ts`: a table of a DFA keeps the level.
- `src/ui/learn/StateTable.test.tsx`: radios, rows, the mistakes and completion for a DFA, and the read-only view; `HelpPanel.test.tsx`, `src/ui/create/TaskEditor.test.tsx`, `WordsEditor.test.tsx`.

## History
- 2026-12-08: written with PD-087.
