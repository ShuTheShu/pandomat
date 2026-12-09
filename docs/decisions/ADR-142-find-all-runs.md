# ADR-142: „Finde alle Läufe“ as an option of „Lauf finden“

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-088). Amends [ADR-135](ADR-135-nondeterministic-acceptors.md).  
**Applies to:** Pandomat v1

## Context
„Lauf finden“ (PD-079) completes a word with one chosen run to Ja. PD-088 asks for every run of a word, so that learners derive the single runs before they merge them („Mitlaufen“, PD-085). The debugger already remembers the runs played per program and word (`tried`, `triedRunKey`) and lists every run of a word (`runsOf`).

## Decision
- **Task format.** The task `findRun` gets `all?: true` in `level-v1` and `LevelTask`. Validation (`TASK_SPEC_MISMATCH`): with `all`, every word's `expected` is the program's verdict (part `words`), and every word has two to `FIND_ALL_RUNS_MAX = 6` runs (part `runCount`, counted by `runsOf`). The other checks of `findRun` stay. Golden cases `LVL-FIND-ALL`, `-VERDICT`, `-TOO-MANY` in TypeScript and Python.
- **When a word is done.** `allRunKeys(program, word)` (`src/state/runs.ts`) names every run of the word with `triedRunKey`, built from `runsOf` and `stopsOf`, the same key a run played with „Selbst wählen“ gets (`triedRunOf`): stops and outcome `accept`, `reject` or `over`. The session keeps `playedRuns` (word id to keys) for the visit. A chosen run that ends (any outcome) adds its key; once every key of the word is there, the word goes into `foundRuns`, which is stored in the level project as before (PD-082). `playedRuns` is not stored: a word not done yet starts over after a reload, at most six runs.
- **Verdicts.** `derivedVerdicts(level)` names the program whose verdicts the words take – `followRun` and `findRun` with `all` – and `withDerivedVerdicts` (formerly `withFollowVerdicts`) applies it after `setTaskChoice`, `setTaskProgram`, `addWord` and `addWordsUpTo`; `setWordExpected` does nothing then. `setFindAll(level, on)` sets the option; turning it off makes every word a Ja-word again, as „Lauf finden“ needs.
- **UI.** `WordList` shows „{found} von {total} Läufen gefunden“ and „Alle Läufe gefunden“; the task label is „Finde alle Läufe“; „Hilfe“ asks „Wie finde ich alle Läufe?“; `TaskEditor` has the option; `WordsEditor` shows derived verdicts.

## Alternatives
- **A new task type:** the debugger view, the choices, the stored `foundRuns` and the validation of the program are those of `findRun`; only the completion and the words differ.
- **Count the runs from the debugger's `tried` list:** it belongs to the simulation store, and the run that just ended reaches it in a nested update after the session sees the end; the session's own `playedRuns` is simpler to read in the word list.
- **Store the played runs:** a new project field for at most six runs per word; replaying them is short, and the found words are stored.

## Consequences
- `types.ts`, `level.ts`, `level-commands.ts`, `nfa.ts` (`FIND_ALL_RUNS_MAX`), `state/runs.ts`, `level-session.ts`, `WordList.tsx`, `StartBanner.tsx`, `HelpPanel.tsx`, `TaskEditor.tsx`, `WordsEditor.tsx`, `tools/validate_bundle.py` and `level-v1` (an optional field) change.

## Evidence
- `fixtures/golden/task-cases.json`: `LVL-FIND-ALL`, `LVL-FIND-ALL-VERDICT`, `LVL-FIND-ALL-TOO-MANY`.
- `src/core/level-commands.test.ts` (`setFindAll`, derived verdicts), `src/state/level-session.test.ts` (three runs, one over, one to Nein; a repeated run counts once).
- `src/ui/learn/WordList.test.tsx`, `StartBanner.test.tsx`, `HelpPanel.test.tsx`, `src/ui/create/TaskEditor.test.tsx`.

## History
- 2026-12-08: written with PD-088.
- 2026-12-08: amended by [ADR-147](ADR-147-runs-written-into-a-table.md) (PD-097): the runs are written into a table; `playedRuns`, `allRunKeys` and the count from the debugger are gone.
