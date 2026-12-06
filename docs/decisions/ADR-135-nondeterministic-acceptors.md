# ADR-135: Nondeterministic acceptors as sets of states, with chosen runs as input

**Status:** Accepted (2026-12-06; coding agent, on the project owner's decision PD-079). Amends [ADR-040](ADR-040-acceptors-help-stages-and-blossom-kinds.md), [ADR-099](ADR-099-acceptor-equivalence-check.md) and [ADR-133](ADR-133-acceptor-views-and-level-rule.md).  
**Applies to:** Pandomat v1

## Context
PD-079 adds NFAs and ε-NFAs for acceptors in a third learning path: several rules for one symbol, and jumps that switch state without reading. The engine rules stay: a simulated step is deterministic and atomic (ADR-003, ADR-007), there is one panda, the debugger works on immutable snapshots, and the level rule „Mit Falle“ / „Ohne Falle“ has one definition (`acceptorRules`, ADR-133). Learners first choose one run themselves, then follow all runs at once (concept [`nondeterministic-and-epsilon-automata.md`](../concepts/nondeterministic-and-epsilon-automata.md) §2.2).

## Decision
- **Level rule.** `acceptor.nondeterminism?: 'nextStates' | 'jumps'` on levels and projects (`AcceptorContext.nondeterminism` at run time). `acceptorRules(trap, nondeterminism?)` stays the single definition and gains `nextStates` and `jumps`; with nondeterminism it is always the „Ohne Falle“ table. `rulesOf(context)` reads it for a context; validation, runs, the checker, equivalence and the editor ask it instead of testing the level. A level with nondeterminism must be „Ohne Falle“, and `acceptor.runView?: 'choose' | 'all'` (the start view) needs nondeterminism (`ACCEPTOR_SPEC_MISMATCH`).
- **Jumps are ordinary transitions.** A jump is an acceptor transition with `actions: []` and `blossomKind: any` (`isJump`). No new transition type, so the hash of every existing file stays the same. Jumps never cover a symbol and never overlap a rule; without `jumps` they are the error `JUMP_NOT_ALLOWED`. With `nextStates` the overlap check is skipped for acceptors.
- **All runs as one step between sets.** `src/core/nfa.ts` holds the set semantics of game-semantics §5b: `jumpClosure` (a fixpoint), `startSet`, `readSymbol` (one step from a set to the next, with the moves, the states that drop out and the jumps), `setsOf`, `statesAfter`, `nfaVerdict`. Sets and moves follow the **order of states and rules in the program** rather than ids, so tables, graph and Lauf-Tabelle list them as the learner wrote them. `run.ts` (`stepAllRuns`) and `headless.ts` (`runAllRuns`) use it when the automaton is an acceptor and the context is nondeterministic: the snapshot carries `stateIds` (the set) and `stateId` stays the first state of the set (`''` when empty) for every reader that knows only one state. A step record carries the `SetStep`. New halt reason `noStateLeft`.
- **Chosen runs: the choice is input.** In „Selbst wählen“ (`RunConfig.runView: 'choose'`) the snapshot lists the candidates (`choices`: rules and jumps in program order, at the end of the word the jumps plus `end`) when there is more than one; `stepForward(run, choice)` takes a transition id or `'end'`. Without a choice the step keeps the snapshot (a running simulation pauses). A jump is a step of its own that keeps the world. New halt reason `runOver`. Because the choice is an argument, a step is still a pure function of snapshot and input; step back restores the snapshot before the choice.
- **Runs for display.** `acceptingRun` follows one stored predecessor per state back from the first Ja-state of the last set (the first rule in program order, else the first jump), so the same word always lights up the same run. `runsOf` lists runs depth-first in program order for the Lauf-Tabelle (16 listed, counted up to 100 000) and never repeats a state by jumps within one position, so jump cycles give finitely many runs. Both are display data and never decide anything.
- **Equivalence.** `acceptorsEquivalent` searches pairs of sets when the context is nondeterministic – the subset construction on the fly, never shown. The automata of path 3 have at most a handful of states.
- **Task and questions.** A new task type `findRun` (`{ type: 'findRun', program }`, „Lauf finden“): every word of the level must expect `accept` and have a run to Ja (`TASK_SPEC_MISMATCH` otherwise). Two new question kinds for nondeterministic levels: `statesAfter` (the set after `step` symbols, 0 … word length; answer: ids in program order, the empty set as `-`) and `runCount` (`QUESTION_UNDEFINED` with reason `tooManyRuns` beyond the count limit). An optional `acceptor.given` is an automaton shown read-only beside the task; it is validated with jumps allowed (`TASK_SPEC_MISMATCH`, part `given`) and never runs as the learner's program.
- **Formats.** `common-v1` gets `$defs/nondeterminism`; `level-v1` gets `nondeterminism`, `runView`, `given`, the `findRun` task and the two question kinds (step minimum 0); `project-v1` gets `nondeterminism`. Existing files stay valid and unchanged.

## Alternatives
- **Set semantics only, no chosen runs:** simpler, but the first stage of the concept (the learner chooses the run) would have no engine support; a UI-only walk would duplicate the engine and could disagree with it.
- **A choice as part of the automaton state (a hidden oracle):** steps would no longer be a function of what the learner sees, and step back would need to restore the oracle.
- **A separate transition type for jumps:** clearer in the type, but it changes the format and the hash of no existing file needs it; `actions: []` with `blossomKind: any` is unambiguous for acceptors, which otherwise always `move`.
- **Sets sorted by state id:** the concept's first draft. Program order keeps the order the learner sees in the table and the graph, and is just as fixed.
- **Making DFAs a set of one state:** would change every snapshot and every existing test; `stateIds` is only set for nondeterministic runs.

## Consequences
- Every caller of `acceptorRules(context.trap)` now calls `rulesOf(context)`; the AGENTS.md rule „level rule only in `acceptorRules`“ keeps holding.
- Readers of `snapshot.stateId` keep working for sets; views that know sets read `stateIds` and `lastStep.set`.
- The Python reference in `tools/validate_bundle.py` implements the same semantics independently (jump closure, sets with predecessors, run count, chosen runs, set equivalence) and checks `findRun`, `given`, the new questions and the new level fields.

## Evidence
- `fixtures/golden/nfa-cases.json` (32 hand-derived cases: validation, sets, run counts, the run shown, chosen runs, equivalence) in `tests/golden/nfa-cases.test.ts` and `tools/validate_bundle.py`.
- `fixtures/golden/task-cases.json`: `PRED-SEVERAL-RUNS` and eleven `LVL-NFA-*`, `LVL-FIND-RUN*` and `LVL-GIVEN*` level-validation cases, both in TypeScript and Python.
- `src/core/nfa.test.ts`: sets, runs, the run to Ja checked as a real run, jumps and cycles, choices, the verdict of sets against the verdict of listed runs on all words up to length 5, equivalence against a hand-made DFA.
- `src/simulation/nfa-run.test.ts`: both views in the debugger model, step back, history, pausing at a choice, jumps and `end`.
- `src/simulation/nfa-prediction.test.ts`: the new questions, „Lauf finden“ and the level checks.

## History
- 2026-12-06: written with PD-079 after the concept `docs/concepts/nondeterministic-and-epsilon-automata.md` and its mock-up.
