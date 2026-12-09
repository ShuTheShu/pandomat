# Diagnostics, error codes, and run status (v1)

**Status: Normative** (refines PD-005 to PD-007 and `game-semantics.md`). Codes are stable English identifiers in `SCREAMING_SNAKE_CASE`. They appear in engine results, test results, and golden fixtures, and are never renamed, only added. Every code has the i18n keys `diagnostic.<CODE>.title` and `diagnostic.<CODE>.detail` (ADR-023); a test ensures that both keys exist for every code.

## 1. Shape of a diagnostic

```ts
type Diagnostic = {
  code: DiagnosticCode;
  severity: 'error' | 'warning';
  target: { kind: 'file' | 'world' | 'automaton' | 'state' | 'transition' | 'level' | 'testCase'; id?: string; path?: string };
  params: Readonly<Record<string, string | number | boolean>>;
};
```

Runtime errors also carry the step context `{ step, stateId, transitionId, actionIndex? }`. `step` is the **attempted** step (1-based); the run's step counter stays at the last successful step (PD-005). Coordinates are always passed in parameters as `x`, `y` (0-based as in the files); the UI shows them as „(x | y)“ and labels the grid axes accordingly.

## 2. Runtime errors

| Code | Trigger | Parameters |
|---|---|---|
| `BLOCKED_BY_ROCK` | `move` onto a cell with a rock | `x`, `y`, `direction` |
| `CANNOT_PUSH_BONSAI` | The cell behind the bonsai is occupied by a rock, bonsai, or panda | `x`, `y` (target cell of the bonsai), `blockedBy: rock \| bonsai \| panda` |
| `NO_BLOSSOM_HERE` | `pickBlossom` without a blossom on the panda's cell | `x`, `y` |
| `BLOSSOM_ALREADY_PRESENT` | `placeBlossom` on a cell with a blossom | `x`, `y` |
| `NO_MATCHING_TRANSITION` | No transition of the current state matches | `stateId`, sensor values |
| `AMBIGUOUS_TRANSITION` | More than one transition matches – reachable only with an unvalidated automaton through the engine API (PD-006) | `transitionIds` |
| `UNDECIDED_AT_END_OF_WORD` | Acceptor, level rule „Mit Falle“: the word ends in a state without an end-of-word decision (PD-012) | `step`, `stateId` |

The catalog texts of the four action errors name the cell. In a level's result box, in „Erkläre den Fehler“ (explain the error) and in direct control, the app tells them relative to the panda instead („Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.“) and gives the cell only to screen readers (PD-055); the debugger details and the sandbox show the catalog text. Code and parameters are the same.

## 3. Automaton validation

Validation runs in **two phases**. Phase 2 runs only if phase 1 yields no errors; this keeps statements about overlap and reachability unambiguous.

**Phase 1 – structure (errors):**

| Code | Meaning |
|---|---|
| `LIMIT_EXCEEDED` | A limit from PD-007 is exceeded (`limit`, `actual`, `max`) |
| `START_STATE_UNKNOWN` | `startStateId` does not refer to a normal state |
| `RESERVED_STATE_ID` | A normal state uses the ID `STOP` |
| `DUPLICATE_STATE_ID` / `DUPLICATE_TRANSITION_ID` | ID assigned more than once |
| `TRANSITION_FROM_STOP` | Transition with `from: "STOP"` |
| `TRANSITION_FROM_UNKNOWN` / `TRANSITION_TO_UNKNOWN` | Source or target is neither a normal state nor (for the target) `STOP` |
| `CONDITION_ON_UNSELECTED_SENSOR` | Condition on a sensor that the source state has not selected |
| `CONDITION_MISSING_SENSOR` | A selected sensor is missing from the condition (PD-006: every selected sensor exactly once) |
| `EXCLUSIVE_SENSORS` | A state selects both `onBlossom` and `blossomKind` (target: the state; PD-033, ADR-092) |
| `DUPLICATE_SENSOR` | A state lists the same sensor more than once (`sensor`) |
| `ACCEPTOR_SENSOR_NOT_ALLOWED` | Acceptor: a state selects sensors other than exactly `blossomKind` (PD-012) |
| `ACCEPTOR_ACTION_NOT_ALLOWED` | Acceptor: the action of a transition is not exactly `move`, and it is not a jump (no action, symbol `any`, PD-079) |
| `ACCEPTOR_STOP_NOT_ALLOWED` | Acceptor: transition to `STOP` |
| `JUMP_NOT_ALLOWED` | Acceptor: a jump (a rule without an action that reads nothing, PD-079) where the level or project allows no jumps |
| `ACCEPTING_ON_MEALY` | `accepting` on a state of a Mealy automaton |

**Phase 2 – semantics:**

| Code | Severity | Meaning |
|---|---|---|
| `OVERLAPPING_TRANSITIONS` | Error | Two transitions of the same state are applicable at the same time (definition: `game-semantics.md` §5). One diagnostic per pair, `transitionIds` sorted lexicographically. Not reported for acceptors whose level or project allows several next states (PD-079); jumps never overlap. |
| `MULTIPLE_ACTIONS` | Error | Only under a level rule: the level sets `maxActionsPerRule` and a transition has more actions (`count`, `max`; PD-011, ADR-091). Without that rule, up to 20 actions per transition are valid (format limit, phase 1 `LIMIT_EXCEEDED` above). The editor offers „In Einzelschritte aufteilen“ (split into single steps) (`splitActions`). |
| `SENSOR_NOT_AVAILABLE` | Error | Only under a level rule: the level sets `allowedSensors` and a state selects a sensor that is not in it (`sensor`; target: the state; PD-037, ADR-105). The editor does not offer such a sensor; it only shows a sensor a state already selects, so it can be switched off. Without that rule every sensor is valid. |
| `INCOMPLETE_COVERAGE` | Warning | At least one of the `2^k` sensor assignments of a state has no transition (target: the state; `missingCount`; `missing`: one missing case as short as possible, e.g. `rockFront=true,onBlossom=false`, empty when the state has no rule; `moreCount`: missing assignments the case does not stand for; ADR-103). The editor names the case in words: „Was soll der Panda in „Zustand 1“ tun bei „Felsen vorne: ja“? Dafür fehlt eine Regel.“ |
| `UNREACHABLE_STATE` | Warning | The state cannot be reached from the start state via transitions |
| `STOP_UNREACHABLE` | Warning | No transition leads from the start state to `STOP`; the program can never end normally |
| `DUPLICATE_STATE_NAME` | Warning | Two states have the same name after trimming and ignoring case |

Acceptors are checked with the alphabet and level rule („Mit Falle“ / „Ohne Falle“, PD-076) of their level or project (PD-012). Instead of `INCOMPLETE_COVERAGE` and `STOP_UNREACHABLE`, the following applies:

| Code | Severity | Meaning |
|---|---|---|
| `ACCEPTOR_INCOMPLETE` | Warning | „Mit Falle“ only: a state lacks the rule for a symbol of the alphabet (`symbol`) – the table shows „– fehlt noch“. It prevents completing the level. Under „Ohne Falle“ a missing rule says „Nein“. |
| `END_OF_WORD_UNDECIDED` | Warning | „Mit Falle“ only: a state has no end-of-word decision yet (`stateId`) – „? noch offen“. Prevents completion. Under „Ohne Falle“ it means „Nein“. |
| `SYMBOL_NOT_IN_ALPHABET` | Warning | A rule names a symbol that does not occur in the alphabet (`symbol`) |
| `NO_ACCEPTING_STATE` | Warning | No reachable state is a yes state; the automaton always says no |
| `PATTERN_INCOMPLETE` | Error | „Muster schreiben“ and the sandbox kind „Muster“ (PD-081, ADR-136): the learner's pattern does not parse yet (`reason`: the parser's error code, `at`: the token). The pattern cannot run or be tested; the reason is worded where the run would start. |

The severity is fixed per code; the level rule only decides whether a code is reported (`acceptorRules(trap)`).

## 3a. Rejected editor actions

`CANNOT_REMOVE_LAST_STATE` – the only normal state cannot be deleted (an automaton has at least one state, PD-006). Limits from PD-007 while editing report `LIMIT_EXCEEDED`. Unknown IDs in editor commands are programming errors, not diagnostics.

`READ_ONLY_PROGRAM` – the program is given and can only be read: the program of a „Was passiert?“ (what happens?) level and both acceptors of a „Gleich oder verschieden?“ (same or different?) level (PD-034). In levels with a start program, an edit that breaks a lock is refused with `LOCKED_PART_CHANGED` (section 5a, ADR-096); edits that keep existing violations (for example of an imported project) are allowed.

`ALL_CASES_HAVE_RULES` – a new arrow in the graph of a panda program, when every rule of its state already does something (an action or a next state other than „Stopp“). Every case of a state has exactly one rule (PD-046, ADR-112); a new arrow redirects the first rule without action that leads to „Stopp“, and there is none (target: the state).

## 4. World validation (errors)

`WORLD_SIZE_OUT_OF_RANGE` (width/height outside 3–20), `OBJECT_OUT_OF_BOUNDS`, `DUPLICATE_OBJECT` (same coordinate in the same layer), `OVERLAP_PANDA_ROCK`, `OVERLAP_PANDA_BONSAI`, `OVERLAP_ROCK_BONSAI`, `OVERLAP_ROCK_BLOSSOM`. Panda/blossom and bonsai/blossom are allowed. Decorations are not checked for occupancy.

## 5. Level validation

Acceptor levels (PD-012): errors `ACCEPTOR_SPEC_MISMATCH` (mode and data do not match, invalid alphabet, test worlds present), `DUPLICATE_WORD`, `WORD_SYMBOL_NOT_IN_ALPHABET`, `NO_MAIN_TEST_CASE` (no words), `LIMIT_EXCEEDED` (`wordsMax`, `wordLengthMax`); warnings `NO_POSITIVE_EXAMPLE`, `NO_NEGATIVE_EXAMPLE`. The level checker reports `AUTOMATON_KIND_MISMATCH` if the kind of automaton does not match the mode.

Errors (other levels): `NO_MAIN_TEST_CASE`, `MULTIPLE_MAIN_TEST_CASES`, `MAIN_TEST_CASE_NOT_REQUIRED`, `DUPLICATE_TEST_CASE_ID`, `MISSING_HALTED_NORMALLY`, `CRITERION_OUT_OF_BOUNDS`, and all world errors per test world (`target.kind = testCase`). Warning: `CONFLICTING_CRITERIA` (e.g., two different `pandaAt` or `pandaFacing` in the same test world, or `blossomAt` and `noBlossomAt` on the same square, ADR-149).

Further task types (PD-034, ADR-100), errors:

| Code | Meaning |
|---|---|
| `TASK_SPEC_MISMATCH` | A field does not fit the kind of level (param `part`): start program, locks, `maxStates` or `offerSplit` outside a build level; locks without a start program; `fromLevel` missing for `continue`, present otherwise, or naming the level itself; a predict level without a program although it asks more than `belongs`; a Mealy question in an acceptor level or the reverse; duplicate question ids; zero or more than 10 questions; a distinguish level that is not an acceptor level or has example words; a „Sprungtabelle“ (`table` or `givenTable` `'jumps'`) without jumps; empty names; a given program of a predict or distinguish level with validation errors (param `code`: the first error), or a start program with structure errors. |
| `START_KIND_MISMATCH` | A given program (`part`: `start`, `program`, `programs.0`, `programs.1`) is a Mealy automaton in an acceptor level or the reverse. |
| `LOCK_TARGET_MISSING` | `locks.lockedStates` or `locks.lockedRules` name ids that the start program does not contain (`ids`). |
| `QUESTION_TARGET_MISSING` | A question names no existing test world or example word, names one although it is `failingWorld`, or a `stateAfter` question has no step 1–30 (`question`). |
| `QUESTION_UNDEFINED` | Computed by the simulation layer, not by `validateLevel` (it needs runs): the question has no defined answer (`question`, `reason`: `stepLimit` – „hört nie auf“ (never stops) is only an answer when a configuration repeats before the step limit, ADR-098; `neverEnds`, `notHalting`, `tooShort`, `noVerdict`, `world`, `program`; `tooManyRuns` – „Wie viele Läufe?“ (how many runs?) only counts up to 100 000 runs, PD-079, and „Warum Ja oder Nein?“ (why yes or no?) takes at most the 16 runs of the Lauf-Tabelle, PD-089; `oneRun` and `everyRunYes` – „Warum Ja oder Nein?“ needs two runs or more, and a Ja-word with a run that does not end in a Ja-state, ADR-143). The level editor and CI report it; a built-in level never has one. |
| `START_ALREADY_SOLVES` | Warning of the level editor: the start program of a „Finde den Fehler“ (find the bug) or „Ergänze das Programm“ (complete the program) level already passes every required test world. |

## 5a. Requirements of a level

Requirements block completion but never a run (PD-034). The level checker reports them as `openItems`; the level summary shows them once every world passed (the other worlds are checked when the chosen one passes, PD-051).

| Code | Meaning |
|---|---|
| `LOCKED_PART_CHANGED` | The program changed a locked part compared with the start program (param `lock`: the kind of change, `state` for a locked state, `rule` for a locked rule; target: the state, rule or automaton, ADR-096). |
| `TOO_MANY_STATES` | The program has more states than the level allows (`actual`, `max`; ADR-101). |
| `PATTERN_LANGUAGE_DIFFERS` | „Muster schreiben“ (PD-081, ADR-136): the learner's pattern does not fit exactly the language of the level's reference pattern. `word`: the shortest word where they differ (as stored letters, the first in alphabet order), `fits`: whether the learner's pattern fits it. |
| `GIVEN_LANGUAGE_DIFFERS` | A conversion (PD-084, ADR-139): an automaton built beside a given automaton or pattern (`acceptor.given`, `acceptor.givenPattern`) does not say the same on every word. `word`: the shortest word where they differ (as stored letters, the first in alphabet order), `fits`: whether the learner's automaton says Ja to it, `pattern`: whether the given one is a pattern. |

„Lösbarkeit nicht bestätigt“ (solvability not confirmed) is **not** a diagnostic but a level status (PD-003).

## 6. Import

`FILE_TOO_LARGE`, `INVALID_JSON`, `JSON_TOO_DEEP`, `UNKNOWN_FORMAT`, `UNSUPPORTED_SCHEMA_VERSION` (higher than known → reject; lower → migrate), `SCHEMA_VIOLATION` (`path` as a JSON Pointer; also for an ID that names an `Object.prototype` member such as `constructor`, ADR-095), `LIMIT_EXCEEDED`. ID conflicts are not errors; they lead to the conflict dialog (keep / rename / replace after explicit confirmation).

## 7. Run status of the simulation

| Status | Terminal | Meaning |
|---|---|---|
| `ready` | no | Initial snapshot, step 0 |
| `running` | no | Automatic stepping active (the clock lies outside `core`/`simulation`) |
| `paused` | no | Paused, can be resumed |
| `haltedNormally` | yes | Stop state reached; for acceptors the word has ended or been decided (`verdict`, `haltReason`: `endOfWord`, `noRule` „Ohne Falle“; with several runs `noStateLeft` – no state left before the end – and in „Selbst wählen“ `runOver` – the chosen run has no rule for the next symbol, `game-semantics.md` §5b) |
| `stoppedByUser` | yes | Ended manually; never satisfies `haltedNormally` |
| `error` | yes | Runtime error (section 2), world/state as before the failed step |
| `stepLimitExceeded` | yes | `maxSteps` reached without stop (PD-005) |

Transitions:

- `ready` → `running` (start) or → `paused` / terminal (single step).
- `running` → `paused` (pause) or → terminal (result of a step).
- `paused` → `running` (resume) or → `paused` / terminal (single step).
- „Selbst wählen“ (PD-079): a step that needs a choice and has none keeps the snapshot and lists the candidates (`choices`); `running` → `paused` there.
- `running` / `paused` → `stoppedByUser` (stop).
- any status → `ready` (reset to the initial snapshot).
- any status with step > 0 → `paused` at the previous snapshot (step backward, also from terminal statuses). The future path is discarded only when a new step is executed afterward (`game-semantics.md` §7).
- **End snapshot.** A run that ended with `haltedNormally`, `error` or `stepLimitExceeded` remembers that snapshot (`Run.end`). Jumping in the history back to its step restores it with its status, diagnostic and verdict, so single step and start stay unavailable there; there is no step from `STOP` and no step `maxSteps + 1`. A new step from an earlier snapshot discards the end snapshot. After an `error` the failed step is not recorded; the end snapshot sits on the last successful step.

**Program or garden changed.** A change of the program (not of its graph layout), of the world or flower bed, or of the custom level discards the run: the debugger starts over at `ready` with the current program, and shows „Programm oder Garten geändert: Der Debugger fängt wieder von vorn an.“ (Program or garden changed: the debugger starts over.) until the next run or reset (tester feedback #17, ADR-103). Until 2026-11-26 such a run was kept as „Veraltet“ (stale, PD-006), viewable but not continuable; that property no longer exists.

## 8. Result of a test world

| Result | Condition |
|---|---|
| `pass` | `haltedNormally` and all criteria met |
| `fail` | `haltedNormally`, but at least one criterion missed (`failedCriteria` with index and type) |
| `error` | Run status `error` (with diagnostic) |
| `stepLimitExceeded` | Run status `stepLimitExceeded` |
| `cancelled` | a headless check of all worlds cancelled |

Predict and distinguish levels have no test world results of the learner: their runs show the given program. A predict level is completed when one „Prüfen“ (check), which checks all questions together (ADR-104), finds every answer correct; a distinguish level when the learner named a word on which the two acceptors give different verdicts, or claimed „Sie sagen immer dasselbe“ (they always agree) for two equivalent acceptors (PD-034).

A result record contains `levelId`, `levelRevision`, `levelHash`, `automatonHash` (ADR-020), `testCaseId`, the result, the step count, and a diagnostic if any. If one of the hashes no longer matches the current state, the result is invalid. `completed` (PD-004) requires `pass` for **all** test worlds with `required: true` and no open requirement (section 5a).

## 9. Golden fixtures

`fixtures/golden/automaton-cases.json` contains normative cases for sections 3 and 7. Error codes are compared there as a sorted set. Codes that can only occur with input that violates the schema (`RESERVED_STATE_ID`, `TRANSITION_FROM_STOP`, `DUPLICATE_SENSOR`, `AMBIGUOUS_TRANSITION`) are covered as TypeScript unit tests through the engine API. Validation cases may name the level rules they are checked under (`rules: { maxActionsPerRule, sensors }`). `fixtures/golden/task-cases.json` covers sections 5 and 5a for the further task types: `QUESTION_UNDEFINED` with its reasons, the cycle proof, `LOCKED_PART_CHANGED` per kind of change, `TOO_MANY_STATES`, acceptor equivalence and the level validation codes of PD-034.
