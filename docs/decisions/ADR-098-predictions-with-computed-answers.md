# ADR-098: Predictions with computed answers and proven cycles

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent); completion and UI amended by ADR-104 (2026-11-26)  
**Applies to:** Pandomat v1

## Context
„Was passiert?“ (what happens?) levels ask questions about a given program (PD-034). A stored answer key would go stale whenever an author edits a world or the program. „Hört nie auf“ (never stops) must not be guessed from the step limit: a run that halts after step 600 is not endless.

## Decision
- **Level field** `task: { type: 'predict', program?, questions }` (ADR-100). A question has `id`, `kind`, `testCaseId` (a test world or, in acceptor levels, an example word; missing only for `failingWorld`) and `step` (only `stateAfter`, 1–30). Kinds: `endCell`, `endFacing`, `outcome`, `endState`, `stateAfter`, `steps`, `blossomsLeft`, `failingWorld` (Mealy) and `verdict`, `belongs` (acceptor). `program` may be missing only if every question is `belongs`.
- **Answers are never stored in the level.** `expectedAnswer(level, question)` in `src/simulation/prediction.ts` runs the given program with `runToCompletion` – the engine of every level – and returns the answer or `QUESTION_UNDEFINED`. `belongs` takes the visible example word's `expected`.
- **Answer form:** a short string per kind (`x,y`; a direction; `halts`/`error`/`neverStops`; a state id or `STOP`; a number; test world ids in level order joined by commas; `accept`/`reject`). `normalizeAnswer` makes „ 04 “ equal to „4“ and ignores the order of a set.
- **Cycle proof:** `runToCompletion(…, { detectCycles: true })` remembers each configuration (state id plus canonical world without decoration, ADR-020). A repetition ends the run with `stepLimitExceeded` and `cycle: { from, length }`. Only then is the outcome `neverStops`. Hitting the step limit without a repetition leaves the outcome undefined. Cycle detection is off for level checks, so their results and goldens are unchanged.
- **Definedness:** end cell, facing and state need a run that halts or errs (after an error, the world as it was before the failing step); steps and blossoms left need a halting run; `stateAfter k` needs at least k steps and k at most the world's step limit (the learner's run never shows a later step).
- **Completion:** every question answered correctly with „Prüfen“ (check). *Amended by ADR-104:* one „Prüfen“ checks all questions together and is enabled only once each has an answer; the run plays after that check, and „zeig es mir“ is one button for the card that counts once. „Prüfen“ is only enabled with an answer; it shows the result and plays the run of the question's world with the debugger available. „Ich weiß es nicht – zeig es mir“ (I don't know – show me) plays the run without an answer and counts once per question as strong help (ADR-048). An answer given after that still counts.
- **Persistence:** the answers are stored in the level project (`project.answers`, ADR-100); „Nochmal allein versuchen“ removes them.
- **UI:** the given program is read-only (`ProgramEditorState.readOnly`; every edit is refused with `READ_ONLY_PROGRAM`); end cells are chosen on the world or with two selects „Spalte“ (column) and „Zeile“ (row). *Amended by ADR-104 (PD-036):* end cells are chosen only on the world (tap, click, or arrow keys and Enter), without coordinates; the answer form `x,y` stays.

## Alternatives
- **Stored answer keys:** rejected; they go stale and need their own consistency check.
- **„Never stops“ from the step limit:** rejected; it is wrong for long but finite runs.
- **Multiple choice for every kind:** rejected; small answer sets invite guessing. Large domains (cell, state, number) come first; small ones are additions.

## Consequences
- Predict levels have no reference automaton; CI proves that every question is defined (PD-003 as amended by PD-034).
- Runs of a given program are not recorded as test results of the learner.

## Evidence
- `src/simulation/prediction.test.ts` (every kind, proven cycles, no false „never stops“ at the step limit, normalization, validation).
- `src/state/task-types.test.ts` (read-only program, completion, saved answers, strong help).
- `tests/golden/reference-levels.test.ts` (every built-in question defined).

## History
- 2026-11-26: recorded with PD-034.
- 2026-11-26: completion and UI amended by ADR-104 after tester feedback (PD-036).
- 2026-12-08: amended by [ADR-143](ADR-143-why-question.md) (PD-089): the question kind `why`, whose answer is the rule for several runs; reasons `oneRun` and `everyRunYes` for `QUESTION_UNDEFINED`.
