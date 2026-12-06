# ADR-099: Equivalence check for two acceptors

**Status:** Accepted (2026-11-26; decision of the project owner in PD-034, implementation details by the coding agent)  
**Applies to:** Pandomat v1

## Context
„Gleich oder verschieden?“ (same or different?) levels show two acceptors (PD-034). The learner either names a word on which they answer differently or claims „Sie sagen immer dasselbe“ (they always agree). The second claim must be checked for **all** words, not for a sample. The acceptor concept (§6) excludes the product automaton as a topic for learners; the owner allowed it as an internal method (concept Q7).

## Decision
- **Level field** `task: { type: 'distinguish', programs: [A, B], names: [a, b] }` in an acceptor level with alphabet and help stage and **no** example words (`NO_MAIN_TEST_CASE` is relaxed for this task type). Both acceptors must pass validation; in help stages 1–3 they must also be complete (no open case, `openCasesOf`), because a run without a verdict would make the shortest distinguishing word unusable as an answer.
- **Word answer:** both acceptors run on the word's bed with `runToCompletion`; the answer is right when both give a verdict and the verdicts differ (`checkDistinguish` in `src/simulation/distinguish.ts`).
- **„Immer dasselbe“:** `acceptorsEquivalent(a, b, context)` in `src/core/acceptor-equivalence.ts` does a breadth-first search over pairs of positions. A position is a state, the silent „no“ of help stage 4, or a failed run (missing rule in stages 1–3, undecided end of word); missing rules follow `acceptorRules(stage)` – the stage is never compared directly. The search visits at most 52 × 52 pairs, expands symbols in alphabet order and returns the shortest distinguishing word, the first in alphabet order among those.
- **Feedback:** a wrong „immer dasselbe“ says „Es gibt ein Wort mit n Zeichen, bei dem sie verschieden antworten.“ (there is a word of n symbols on which they differ) without the word. A wrong word shows both verdicts.
- **Reference:** CI computes the solution with `distinguishSolution` and compares it with a stored answer (`answer` in `fixtures/levels/seed-reference-automata.json`).

## Alternatives
- **Brute force over all words up to a length:** rejected as the checker; it cannot prove equivalence. It stays as a property test.
- **Minimizing both automata and comparing:** rejected; more code for the same result.
- **A hidden judge automaton** („Die Gärtnerin weiß es“): not now (concept Q8).

## Consequences
- Distinguish levels have no test worlds of their own: the world shows the learner's word, run by the acceptor chosen with „Automat von …“.

## Evidence
- `src/core/acceptor-equivalence.test.ts` (equal languages, shortest word, silent no; property test against brute force over all words up to length 8 for random acceptors with up to four states).
- `src/state/task-types.test.ts` (wrong claim with length hint, correct word completes).

## History
- 2026-11-26: recorded with PD-034.
- 2026-12-06: amended by [ADR-135](ADR-135-nondeterministic-acceptors.md) (PD-079): nondeterministic acceptors are compared by a search over pairs of sets of states.
