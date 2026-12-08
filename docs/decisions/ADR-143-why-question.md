# ADR-143: „Warum Ja oder Nein?“ as a question kind with a computed reason

**Status:** Accepted (2026-12-08; coding agent, on the project owner's decision PD-089). Amends [ADR-098](ADR-098-predictions-with-computed-answers.md) and [ADR-135](ADR-135-nondeterministic-acceptors.md).  
**Applies to:** Pandomat v1

## Context
PD-089 asks learners to say why an automaton with several runs says Ja or Nein, choosing among the rule and its usual misreadings („every run“, „one run fails“). Predict answers are computed, never stored (ADR-098); questions about several runs exist only in nondeterministic levels (ADR-135).

## Decision
- **Format.** A new question kind `why` in `QUESTION_KINDS` and in `level-v1`, about an example word (`testCaseId`), without `step`. Answers are `WHY_ANSWERS`: `someYes`, `everyYes`, `someNotYes`, `noneYes`. It is an acceptor question and a question about several runs (`TASK_SPEC_MISMATCH`, part `questionKind`, in a level without `nondeterminism`), and it is not allowed in a level that shows a pattern (same part); `setTaskPatterns` drops it, `setNondeterminism(undefined)` drops it like `statesAfter` and `runCount`.
- **Answer.** `expectedAnswer` (`simulation/prediction.ts`) lists the runs with `runsOf`: `someYes` if `nfaVerdict` is `accept`, else `noneYes`. `QUESTION_UNDEFINED` with reason `tooManyRuns` for more than `RUN_LIST_MAX` (16) runs, `oneRun` for fewer than two, and `everyRunYes` for a Ja-word whose runs all end in a Ja-state – then „Jeder Lauf“ would be right too. A run that is over early does not end in a Ja-state.
- **UI.** `QuestionCard` shows four radio buttons, each answer with its verdict first, and moves on to the next open question after a choice like the other word questions; `answerText` gives the answer sentence for the help („Warum stimmt meine Antwort nicht?“). `TaskEditor` offers „Warum Ja oder Nein?“ only where the format allows it.
- **Python.** `tools/validate_bundle.py` mirrors the answer with its own run walk (`nfa_run_ends`, `why_answer`) and the format checks. Golden cases: `PRED-SEVERAL-RUNS` (`y1`, `y2`), `PRED-WHY-UNDEFINED` (`everyRunYes`, `oneRun`).

## Alternatives
- **A follow-up card after a result** (after a word of „Mitlaufen“, say): it would need its own state in the session and a place in every task; a question kind reuses checking, help, the editor and the stored format.
- **Store the right answer:** the rule decides it, so computing it keeps levels and engine in step (ADR-098).
- **Allow it whenever the verdict is defined:** with one run, or a Ja-word whose runs all end in Ja, a wrong idea would also be true, and the question would reward a misreading.

## Consequences
- `types.ts`, `level.ts`, `level-commands.ts`, `prediction.ts`, `QuestionCard.tsx`, `TaskEditor.tsx`, `level-v1`, `tools/validate_bundle.py` and the diagnostic text of `QUESTION_UNDEFINED` change.

## Evidence
- `fixtures/golden/task-cases.json`: `PRED-SEVERAL-RUNS`, `PRED-WHY-UNDEFINED`.
- `src/simulation/nfa-prediction.test.ts`, `src/core/level-commands.test.ts` (patterns drop it), `src/ui/learn/QuestionCard.test.tsx`, `src/ui/create/TaskEditor.test.tsx`.

## History
- 2026-12-08: written with PD-089.
