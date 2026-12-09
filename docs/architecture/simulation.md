# Simulation

The simulation turns an automaton and a world into a sequence of immutable snapshots. It lives in
[`src/simulation/`](../../src/simulation/), imports only `core`, and has no clock: every operation is
a pure function. The clock that makes a run "play" is in
[`src/state/simulation.ts`](../../src/state/simulation.ts). The normative rules are in
[`game-semantics.md`](../specification/game-semantics.md) §6–§7 and
[`diagnostics-and-run-status.md`](../specification/diagnostics-and-run-status.md) §7.

Three callers share the same engine, which is why its results agree everywhere:

| Caller | Function | Keeps history |
|---|---|---|
| Debugger (sandbox, levels, lessons) | `createRun` / `stepForward` in [`run.ts`](../../src/simulation/run.ts) | yes |
| Level checker (the other worlds after a passing run, PD-051; solvability of custom levels, CI) | `runToCompletion` in [`headless.ts`](../../src/simulation/headless.ts) via [`level-checker.ts`](../../src/simulation/level-checker.ts) | no |
| Direct control | `applyAction` from [`core/actions.ts`](../../src/core/actions.ts) in the simulation store | practice list only |

## One atomic step

`executeStep(automaton, stateId, world, step)` in [`step.ts`](../../src/simulation/step.ts):

```mermaid
flowchart TD
  start(["executeStep(automaton, stateId, world, step)"])
  read["readSensors(world, state.selectedSensors)<br/>each selected sensor read once"]
  match["filter outgoing rules with<br/>transitionMatches(rule, selected, values)"]
  none{"How many<br/>rules match?"}
  noRule["error NO_MATCHING_TRANSITION"]
  ambiguous["error AMBIGUOUS_TRANSITION"]
  apply["applyActions(world, rule.actions)<br/>each action on the result of the previous one"]
  ok{"All actions<br/>succeeded?"}
  rollback["error with actionIndex<br/>original world is kept;<br/>failed: world where it got stuck (display)"]
  commit["ok: new world plus StepRecord<br/>from, to, rule, sensor values, actions"]

  start --> read --> match --> none
  none -->|"0"| noRule
  none -->|"more than 1"| ambiguous
  none -->|"exactly 1"| apply --> ok
  ok -->|"no"| rollback
  ok -->|"yes"| commit
```

Why it is shaped this way:

- **Sensors before actions.** All sensor values are read from the world as it was before the step,
  so a rule's actions cannot change what the same step "saw" (game semantics §6).
- **Working copy without copying.** Worlds are immutable. `applyActions` in
  [`actions.ts`](../../src/core/actions.ts) builds a new world per action; if action *i* fails, the
  function returns the failure and the caller still holds the untouched original. Commit means
  "use the last world", rollback means "drop it"
  ([ADR-007](../decisions/ADR-007-atomic-steps.md)).
- **A rule's action sequence is executed atomically.** The engine runs any list length. How many
  actions a rule may hold is decided by validation: the format limit `LIMITS.actionsPerTransitionMax`
  (20, `LIMIT_EXCEEDED`) and, for levels with `maxActionsPerRule`, the program rules passed in as
  `RunConfig.rules` (`MULTIPLE_ACTIONS`). A level restricts it without engine changes
  ([ADR-091](../decisions/ADR-091-action-sequences-and-one-action-level-rule.md)). The same rules
  carry the sensors a level offers (`SENSOR_NOT_AVAILABLE`,
  [ADR-105](../decisions/ADR-105-sensors-a-level-withholds.md)).
- **Diagnostics carry the step context** (`step`, `stateId`, `transitionId`, `actionIndex`) so the
  debugger can explain exactly where a run failed. A failed action also returns `failed`, the world
  after the actions before it; the run keeps it as `snapshot.failedStep` only for showing where the
  panda got stuck, while `snapshot.world` stays the world before the step
  ([ADR-114](../decisions/ADR-114-failed-step-shows-where-it-got-stuck.md)).

## Run status

A `Run` ([`run.ts`](../../src/simulation/run.ts)) is `{ config, snapshot, history, end? }`.
`RunConfig` holds the automaton, the initial world, `maxSteps`, the acceptor context and the
level's program rules (`rules`). `createRun` validates with
`validateAutomaton(automaton, acceptor, rules)`, refuses automata or worlds with errors and returns
the diagnostics instead (PD-006). It then deep-copies the config, so later edits of the source
documents cannot reach a running simulation.

```mermaid
stateDiagram-v2
  [*] --> ready : createRun
  ready --> running : start
  paused --> running : start
  running --> paused : pause
  ready --> paused : stepForward
  running --> running : stepForward (clock)
  paused --> paused : stepForward
  running --> haltedNormally : rule to STOP or acceptor verdict
  paused --> haltedNormally : rule to STOP or acceptor verdict
  running --> error : runtime diagnostic
  paused --> error : runtime diagnostic
  running --> stepLimitExceeded : step reaches maxSteps
  paused --> stepLimitExceeded : step reaches maxSteps
  running --> stoppedByUser : stop
  paused --> stoppedByUser : stop
  haltedNormally --> paused : stepBack or jumpTo
  error --> paused : stepBack or jumpTo
  stepLimitExceeded --> paused : stepBack or jumpTo
  stoppedByUser --> paused : stepBack or jumpTo
  paused --> haltedNormally : jumpTo end step (run.end)
  paused --> error : jumpTo end step (run.end)
  paused --> stepLimitExceeded : jumpTo end step (run.end)
```

- `reset` returns from any status to `ready` with a fresh history; it is omitted above for clarity.
  The status names are those of the specification; `notStarted` exists only as a *progress* status
  of a level, never as a run status.
- **The end is remembered.** A step that ends the run (`haltedNormally`, `error`,
  `stepLimitExceeded`) stores its snapshot as `run.end`. `snapshotAt` returns it for that step, so
  scrubbing the history back to the last step restores the end status with its diagnostic or
  verdict instead of `paused`; the debugger then offers no step from STOP and no step `maxSteps + 1`.
  A non-terminal step from an earlier snapshot drops `end`. `stepForward` also refuses to step from
  STOP. After an `error` the failed step is not recorded; the history ends with the last successful
  step, where `end` sits.
- **Four different endings.** `haltedNormally` (the program reached STOP, or an acceptor gave its
  verdict), `error`, `stepLimitExceeded` and `stoppedByUser` are distinct results. Only
  `haltedNormally` can satisfy the mandatory success criterion; a manual stop never counts.
- **Changes discard the run.** When the program, the world, the bed or a custom level changes
  during a run, the store calls `discardRun()`: the run is dropped (the clock stops with it), the
  debugger starts over with the current program, and `discarded` shows a notice until the next run
  or reset ([ADR-103](../decisions/ADR-103-editor-and-debugger-after-tester-feedback.md), tester
  feedback #17; it replaces the former `stale` flag). Who discards:
  [`sandbox.ts`](../../src/state/sandbox.ts) (program, world or bed changed) and
  [`level-session.ts`](../../src/state/level-session.ts) (program or level changed). A practice copy
  of direct control stays.
- **The clock.** `createSimulationStore` keeps one `setTimeout` only while the status is `running`
  and calls `tick()`, which calls `stepForward`. Each wait lasts one interval per action of the step
  just made (`stepInterval(speed, actions)`), so the animation of every action fits (tester feedback
  #27, [ADR-103](../decisions/ADR-103-editor-and-debugger-after-tester-feedback.md)). Steps without an
  action take no time: `tick()` runs on through them up to the next step with an action, which is
  played; the first step follows „Start“ at once
  ([ADR-108](../decisions/ADR-108-playback-paced-by-actions.md)). Every step is still recorded.
  Intervals range from 1000 ms to 60 ms per action; the fastest speed executes up to 500 steps per
  16 ms tick without animation (`SPEED_INTERVAL`, `MAX_STEPS_PER_TICK`). The engine step stays one
  atomic step; only its presentation takes longer.

## History, checkpoints and replay

Storing a full world for every step would cost memory on long runs (up to 100 000 steps on a 20 × 20
world, PD-007). [`history.ts`](../../src/simulation/history.ts) therefore keeps
([ADR-028](../decisions/ADR-028-simulation-history.md)):

- a small `StepRecord` for every step (from, to, rule id, sensor values, actions);
- a full world as checkpoint at step 0 and every `CHECKPOINT_INTERVAL` (100) steps;
- an LRU cache of the last `SNAPSHOT_CACHE_SIZE` (256) worlds that were looked at.

```mermaid
flowchart LR
  ask(["worldAt(history, step)"])
  cache{"in cache?"}
  hit["return cached world"]
  cp["load checkpoint k = floor(step / 100)"]
  replay["replay recorded actions<br/>of steps 100k+1 .. step"]
  store["remember in LRU cache"]
  ask --> cache
  cache -->|"yes"| hit
  cache -->|"no"| cp --> replay --> store
```

Replay uses only the recorded actions, not the automaton, because the record already says what
happened; a replay failure would be a bug and throws. `stepBack` and `jumpTo` move the snapshot
within the recorded steps (status becomes `paused`, except on the step of `run.end`, see above); the
future stays available until a new step is executed, which truncates it. `seek(step)` in the store
also goes beyond the recorded steps: it pauses a playing run and steps forward without animation
until the step or the end of the run (the Lauf-Tabelle's „Ganzer Lauf“ and „Mitlaufen“, ADR-140). Internally, versions that extend each other share one append-only
branch; truncation forks a new branch, so older `History` values stay valid. The 100 000-step load
test is [`tests/integration/long-run.test.ts`](../../tests/integration/long-run.test.ts).

The paw trail ([`trail.ts`](../../src/simulation/trail.ts)) is derived the same way: from the initial
world and the recorded actions up to the shown step. `stepTrails` continues the trail before a step
action by action, so the animation of a step shows each mark when its move is played
([ADR-108](../decisions/ADR-108-playback-paced-by-actions.md)).

## Level checker

[`checkLevel(level, automaton, { start })`](../../src/simulation/level-checker.ts) runs one unchanged
automaton on every test world of a level, headless and in the level's order. Broken locks and too many
states are reported as `openItems` and also block completion (see
[Further task types](#further-task-types)):

```mermaid
flowchart TD
  start(["checkLevel(level, automaton)"])
  validate["validateLevel(level)<br/>kind of level vs. kind of automaton<br/>validateAutomaton(automaton, acceptor context,<br/>programRulesOf(level))"]
  errs{"errors?"}
  refuse["ok: false, errors"]
  kind{"acceptor level?"}
  worlds["for each test case:<br/>checkTestCase = runToCompletion<br/>then evaluate criteria on final world"]
  words["for each example word:<br/>checkWord = runToCompletion on wordWorld(word)<br/>then compare verdict"]
  open["openCasesOf(automaton, context)"]
  doneP["completed = every required world passed"]
  doneA["completed = every word passed<br/>and no open case"]

  start --> validate --> errs
  errs -->|"yes"| refuse
  errs -->|"no"| kind
  kind -->|"no"| worlds --> doneP
  kind -->|"yes"| words --> open --> doneA
```

- A test world's outcome is `pass`, `fail` (criteria not met, with the failed criteria),
  `error` (with the runtime diagnostic) or `stepLimitExceeded`.
- `runToCompletion` treats reaching STOP in step `maxSteps` as a normal end; otherwise the run stops
  with `stepLimitExceeded` before step `maxSteps + 1` (PD-005).
- **Same engine as the debugger.** In a level session, every run that ends on its own (not a manual
  stop, not stale) is recorded as the result of its world by running `checkTestCase` or `checkWord`
  again headless (`recordFinishedRun` in [`level-session.ts`](../../src/state/level-session.ts)).
  Because the engine is deterministic, the result equals what the learner just watched.
- Results are keyed by the semantic automaton form and the level revision
  ([domain-model.md](domain-model.md#identifiers-revisions-and-hashes)). Once every required world
  has a current `pass`, the level is completed (`progress.markCompleted`). A passing run calls
  `testAll()` at once, which checks the other worlds headless (PD-051, ADR-116).
- The same checker decides solvability of custom levels (`solvability()` in
  [`level-library.ts`](../../src/state/level-library.ts)) and, in CI, that every built-in level's
  reference automaton passes ([`tests/golden/reference-levels.test.ts`](../../tests/golden/reference-levels.test.ts)).

## Further task types

Predict and distinguish levels are not checked by `checkLevel` but by their own entry points, which
use the same `runToCompletion` (PD-034):

```mermaid
flowchart LR
  subgraph build["build levels"]
    cl["checkLevel(level, automaton, { start })"] --> req["levelRequirements:<br/>locks, maxStates, pattern and<br/>given language → openItems"]
  end
  subgraph predict["predict levels"]
    cp["checkPrediction(level, answers)"] --> ea["expectedAnswer(level, question)"]
    ea --> rc["runToCompletion(program, world, maxSteps,<br/>…, { detectCycles: true })"]
  end
  subgraph distinguish["distinguish levels"]
    cd["checkDistinguish(level, answer)"] --> word["word: both verdicts by<br/>runToCompletion on the bed"]
    cd --> same["same: acceptorsEquivalent<br/>(pair search in core)"]
  end
```

- **Cycle proof** ([ADR-098](../decisions/ADR-098-predictions-with-computed-answers.md)): with
  `detectCycles`, the headless runner remembers each configuration (state id and canonical world
  without decoration). A repetition ends the run with `stepLimitExceeded` and `cycle: { from, length }`;
  only then is „hört nie auf“ (never stops) the answer. Level checks run without it.
- **Questions** ([`prediction.ts`](../../src/simulation/prediction.ts)): `expectedAnswer` returns the
  answer as a short string or `QUESTION_UNDEFINED`; `normalizeAnswer` makes the learner's answer
  comparable; `undefinedQuestions` is the check of the level editor and CI.
- **Comparison** ([`distinguish.ts`](../../src/simulation/distinguish.ts)): a word answer is right if
  both acceptors give verdicts and they differ; „Sie sagen immer dasselbe“ is right if the pair search
  of [`acceptor-equivalence.ts`](../../src/core/acceptor-equivalence.ts) finds no word with different
  answers. `distinguishSolution` gives the shortest distinguishing word for CI and the editor.

## Acceptor runs and the level rule

An acceptor runs on a generated *bed* (`wordWorld(word)` in
[`acceptor.ts`](../../src/core/acceptor.ts)): the word in row 1, an empty end-of-word cell after it and
a rock behind that, panda at x = 0 facing east. The rock breaks the torus ring, so the panda never
wraps. Every acceptor rule moves one cell, so one step reads one symbol.

`run.ts` and `headless.ts` add two checks from [`acceptor-run.ts`](../../src/simulation/acceptor-run.ts)
around the normal step:

```mermaid
flowchart TD
  before["endOfWordOutcome before the step<br/>(panda in front of the rock?)"]
  endq{"end of word?"}
  verdict{"endVerdict(state, rules)"}
  yesno["haltedNormally<br/>verdict accept or reject"]
  undecided["error UNDECIDED_AT_END_OF_WORD"]
  step["executeStep"]
  failed{"step failed?"}
  missing["missingRuleOutcome:<br/>Ohne Falle: reject (noRule)<br/>Mit Falle: error"]
  after["endOfWordOutcome after the step"]

  before --> endq
  endq -->|"yes"| verdict
  verdict -->|"decided"| yesno
  verdict -->|"undecided"| undecided
  endq -->|"no"| step --> failed
  failed -->|"yes"| missing
  failed -->|"no"| after --> endq
```

The check before the first step handles the empty word; the check after each step answers as soon as
the last symbol is read. The level rule changes only rules, never the engine. Both rules are defined
in one table, `acceptorRules(trap)`, and every caller (validation, run, checker, equivalence, UI)
asks that function instead of testing the level. The stored field `acceptor.stage` keeps its four
values; `trapOfStage(stage)` is the only reader (`classic` → `optional`, every other stage →
`required`) and `stageOfTrap(trap)` the only writer
([ADR-133](../decisions/ADR-133-acceptor-views-and-level-rule.md)):

| `trap` | Level rule | `endOfWord` | `missingRule` | `completeToFinish` |
|---|---|---|---|---|
| `required` | „Mit Falle“ (with a trap) | `decide` | `error` | yes |
| `optional` | „Ohne Falle“ (without a trap) | `defaultReject` | `reject` | no |

- `decide`: every state must say yes or no for the end of the word; an undecided end is a runtime
  error and a warning in the editor (`END_OF_WORD_UNDECIDED`).
- `defaultReject`: a state without `accepting: true` rejects at the end of the word; the table shows
  it as „Ende: Nein“.
- `missingRule: 'reject'`: a missing rule ends the run with „Nein“ (`haltReason: 'noRule'`); the
  table offers it as the next state „✕ Nein (sofort)“ and the graph draws it as a red dot.
- `completeToFinish`: the level completes only if `openCasesOf` finds no missing rule and no
  undecided end, even when all example words pass.

How the rules are written („Mit Sensoren“, „Mit Zeichen“, „Kurz“) is a view of the learner, never
part of the level rule (PD-076, `state/rule-views.ts`).

## Several runs (NFA and ε-NFA)

With `nondeterminism` in the context (PD-079, [ADR-135](../decisions/ADR-135-nondeterministic-acceptors.md),
`game-semantics.md` §5b) an acceptor may have several rules for one symbol and jumps. `run.ts` then
dispatches each step by the run view:

```mermaid
flowchart TD
  step["stepForward(run, choice?)"]
  view{"runView"}
  allEnd{"allRunsEnd:<br/>end of word? set empty?"}
  read["readSymbol(set, symbol):<br/>every rule of every state,<br/>then the jump closure; one move"]
  setDone["haltedNormally<br/>endOfWord or noStateLeft"]
  chosenEnd{"chosenRunEnd:<br/>end of word without jumps?<br/>no candidate?"}
  choices{"choicesAt: more than one<br/>candidate and no choice?"}
  wait["keep the snapshot,<br/>list the choices, pause"]
  take["take the rule (move) or the jump<br/>(no move); end at the end of the word"]
  runDone["haltedNormally<br/>endOfWord or runOver"]

  step --> view
  view -->|"all"| allEnd
  allEnd -->|"yes"| setDone
  allEnd -->|"no"| read --> allEnd
  view -->|"choose"| chosenEnd
  chosenEnd -->|"yes"| runDone
  chosenEnd -->|"no"| choices
  choices -->|"yes"| wait
  choices -->|"no"| take --> chosenEnd
```

- **All runs** (`stateIds`): the snapshot holds the set in program order; `stateId` is its first
  state (`''` when empty) for readers that know one state. The step record carries the `SetStep`
  (moves, states that dropped out, jumps, and one predecessor per state). `headless.ts` runs the same
  procedure (`runAllRuns`) for the checker, predictions and the „Was dein Automat sagt“ sample.
- **Choose yourself**: the choice (a transition id or `'end'`) is an argument of `stepForward`, so a
  step stays a pure function of snapshot and input. A pending choice is listed in `choices`; a jump
  is a step of its own that keeps the world.
- **Display data** in `core/nfa.ts`: `acceptingRun` (one run to Ja, from the stored predecessors) and
  `runsOf` (the Lauf-Tabelle, depth-first in program order, counted up to 100 000) never decide
  anything.
- **„Mitlaufen“** ([`core/follow-run.ts`](../../src/core/follow-run.ts), ADR-140) uses the same
  `startSet` and `readSymbol` for the learner's columns: one acceptor step reads one symbol, so the
  step of the debugger is the column of the table. The same holds with one next state per symbol,
  where every set has one state.
- **„Lauf finden“** ([`core/run-entry.ts`](../../src/core/run-entry.ts), ADR-147) checks every step
  the learner writes with the rules of `runsOf`: a run stops only without a rule for the next symbol
  and without a jump, and at the end of the word it may still jump. A finished row has the key of
  its run in `runsOf`, so „Finde alle Läufe“ compares rows with the runs the Lauf-Tabelle lists.

`languageSample()` in the checker runs the automaton on all short words of the alphabet for the
„Was dein Automat sagt“ (what your automaton says) view.

## Direct-control levels

Direct-control levels (`mode: 'direct'`, difficulty 0,
[ADR-072](../decisions/ADR-072-direct-control-levels.md)) have no program. The learner
presses action buttons; `directAction` in [`state/simulation.ts`](../../src/state/simulation.ts)
applies one `applyAction` to a *practice copy* of the selected test world, never to the world itself.
It keeps the worlds before each action ("Schritt zurück", step back) and the action log; the
test world's `maxSteps` caps the number of actions. „Fertig“ (done) calls `checkDirectAttempt`, which
treats the attempt as a normal halt and evaluates the criteria on the steered world.

For custom direct-control levels, the recorded action log becomes the reference solution:
`actionSequenceAutomaton(actions)` in [`level-session.ts`](../../src/state/level-session.ts) turns it
into a sensorless chain of states, packing up to `LIMITS.actionsPerTransitionMax` (20) actions into
each rule, so up to 1000 actions fit into the 50-state limit.
Solvability is then checked by the same level checker as every other level.

Lesson pages use the same mechanism for their small worlds to steer (`createLessonPlay` in
[`lessons.ts`](../../src/state/lessons.ts)).

## Tests

- Unit tests beside each file in `src/simulation/` and `src/core/` (coverage gate 90 % for both).
- Golden fixtures in [`fixtures/golden/`](../../fixtures/golden/) (engine, automaton and acceptor
  cases), run by `tests/golden/*-cases.test.ts` and recomputed independently by
  [`tools/validate_bundle.py`](../../tools/validate_bundle.py).
- See [build-and-delivery.md](build-and-delivery.md#test-pyramid).
