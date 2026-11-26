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
| `UNDECIDED_AT_END_OF_WORD` | Acceptor, help stage 1–2: the word ends in a state without an end-of-word decision (PD-012) | `step`, `stateId` |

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
| `ACCEPTOR_ACTION_NOT_ALLOWED` | Acceptor: the action of a transition is not exactly `move` |
| `ACCEPTOR_STOP_NOT_ALLOWED` | Acceptor: transition to `STOP` |
| `ACCEPTING_ON_MEALY` | `accepting` on a state of a Mealy automaton |

**Phase 2 – semantics:**

| Code | Severity | Meaning |
|---|---|---|
| `OVERLAPPING_TRANSITIONS` | Error | Two transitions of the same state are applicable at the same time (definition: `game-semantics.md` §5). One diagnostic per pair, `transitionIds` sorted lexicographically. |
| `MULTIPLE_ACTIONS` | Error | Only under a level rule: the level sets `maxActionsPerRule` and a transition has more actions (`count`, `max`; PD-011, ADR-091). Without that rule, up to 20 actions per transition are valid (format limit, phase 1 `LIMIT_EXCEEDED` above). The editor offers „In Einzelschritte aufteilen“ (split into single steps) (`splitActions`). |
| `INCOMPLETE_COVERAGE` | Warning | At least one of the `2^k` sensor assignments of a state has no transition (`stateId`, `missingCount`) |
| `UNREACHABLE_STATE` | Warning | The state cannot be reached from the start state via transitions |
| `STOP_UNREACHABLE` | Warning | No transition leads from the start state to `STOP`; the program can never end normally |
| `DUPLICATE_STATE_NAME` | Warning | Two states have the same name after trimming and ignoring case |

Acceptors are checked with the alphabet and help stage of their level or project (PD-012). Instead of `INCOMPLETE_COVERAGE` and `STOP_UNREACHABLE`, the following applies:

| Code | Severity | Meaning |
|---|---|---|
| `ACCEPTOR_INCOMPLETE` | Warning | Help stage 1–3 only: a state lacks the rule for a symbol of the alphabet (`symbol`). In these stages it prevents completing the level. |
| `END_OF_WORD_UNDECIDED` | Warning | Help stage 1–2 only: a state has no end-of-word decision yet (`stateId`). Prevents completion. |
| `SYMBOL_NOT_IN_ALPHABET` | Warning | A rule names a symbol that does not occur in the alphabet (`symbol`) |
| `NO_ACCEPTING_STATE` | Warning | No reachable state is a yes state; the automaton always says no |

The severity is fixed per code; the help stage only decides whether a code is reported.

## 3a. Rejected editor actions

`CANNOT_REMOVE_LAST_STATE` – the only normal state cannot be deleted (an automaton has at least one state, PD-006). Limits from PD-007 while editing report `LIMIT_EXCEEDED`. Unknown IDs in editor commands are programming errors, not diagnostics.

## 4. World validation (errors)

`WORLD_SIZE_OUT_OF_RANGE` (width/height outside 3–20), `OBJECT_OUT_OF_BOUNDS`, `DUPLICATE_OBJECT` (same coordinate in the same layer), `OVERLAP_PANDA_ROCK`, `OVERLAP_PANDA_BONSAI`, `OVERLAP_ROCK_BONSAI`, `OVERLAP_ROCK_BLOSSOM`. Panda/blossom and bonsai/blossom are allowed. Decorations are not checked for occupancy.

## 5. Level validation

Acceptor levels (PD-012): errors `ACCEPTOR_SPEC_MISMATCH` (mode and data do not match, invalid alphabet, test worlds present), `DUPLICATE_WORD`, `WORD_SYMBOL_NOT_IN_ALPHABET`, `NO_MAIN_TEST_CASE` (no words), `LIMIT_EXCEEDED` (`wordsMax`, `wordLengthMax`); warnings `NO_POSITIVE_EXAMPLE`, `NO_NEGATIVE_EXAMPLE`. The level checker reports `AUTOMATON_KIND_MISMATCH` if the kind of automaton does not match the mode.

Errors (other levels): `NO_MAIN_TEST_CASE`, `MULTIPLE_MAIN_TEST_CASES`, `MAIN_TEST_CASE_NOT_REQUIRED`, `DUPLICATE_TEST_CASE_ID`, `MISSING_HALTED_NORMALLY`, `CRITERION_OUT_OF_BOUNDS`, and all world errors per test world (`target.kind = testCase`). Warning: `CONFLICTING_CRITERIA` (e.g., two different `pandaAt` or `pandaFacing` in the same test world).

„Lösbarkeit nicht bestätigt“ (solvability not confirmed) is **not** a diagnostic but a level status (PD-003).

## 6. Import

`FILE_TOO_LARGE`, `INVALID_JSON`, `JSON_TOO_DEEP`, `UNKNOWN_FORMAT`, `UNSUPPORTED_SCHEMA_VERSION` (higher than known → reject; lower → migrate), `SCHEMA_VIOLATION` (`path` as a JSON Pointer; also for an ID that names an `Object.prototype` member such as `constructor`, ADR-095), `LIMIT_EXCEEDED`. ID conflicts are not errors; they lead to the conflict dialog (keep / rename / replace after explicit confirmation).

## 7. Run status of the simulation

| Status | Terminal | Meaning |
|---|---|---|
| `ready` | no | Initial snapshot, step 0 |
| `running` | no | Automatic stepping active (the clock lies outside `core`/`simulation`) |
| `paused` | no | Paused, can be resumed |
| `haltedNormally` | yes | Stop state reached |
| `stoppedByUser` | yes | Ended manually; never satisfies `haltedNormally` |
| `error` | yes | Runtime error (section 2), world/state as before the failed step |
| `stepLimitExceeded` | yes | `maxSteps` reached without stop (PD-005) |

Transitions:

- `ready` → `running` (start) or → `paused` / terminal (single step).
- `running` → `paused` (pause) or → terminal (result of a step).
- `paused` → `running` (resume) or → `paused` / terminal (single step).
- `running` / `paused` → `stoppedByUser` (stop).
- any status → `ready` (reset to the initial snapshot).
- any status with step > 0 → `paused` at the previous snapshot (step backward, also from terminal statuses). The future path is discarded only when a new step is executed afterward (`game-semantics.md` §7).
- **End snapshot.** A run that ended with `haltedNormally`, `error` or `stepLimitExceeded` remembers that snapshot (`Run.end`). Jumping in the history back to its step restores it with its status, diagnostic and verdict, so single step and start stay unavailable there; there is no step from `STOP` and no step `maxSteps + 1`. A new step from an earlier snapshot discards the end snapshot. After an `error` the failed step is not recorded; the end snapshot sits on the last successful step.

„Veraltet“ (stale, PD-006) is an additional property of a run, not a status of its own: a stale run only allows viewing the history and resetting.

## 8. Result of a test world

| Result | Condition |
|---|---|
| `pass` | `haltedNormally` and all criteria met |
| `fail` | `haltedNormally`, but at least one criterion missed (`failedCriteria` with index and type) |
| `error` | Run status `error` (with diagnostic) |
| `stepLimitExceeded` | Run status `stepLimitExceeded` |
| `cancelled` | „Alle Welten testen“ (test all worlds) cancelled by the user |

A result record contains `levelId`, `levelRevision`, `levelHash`, `automatonHash` (ADR-020), `testCaseId`, the result, the step count, and a diagnostic if any. If one of the hashes no longer matches the current state, the result is invalid. `completed` (PD-004) requires `pass` for **all** test worlds with `required: true`.

## 9. Golden fixtures

`fixtures/golden/automaton-cases.json` contains normative cases for sections 3 and 7. Error codes are compared there as a sorted set. Codes that can only occur with input that violates the schema (`RESERVED_STATE_ID`, `TRANSITION_FROM_STOP`, `DUPLICATE_SENSOR`, `AMBIGUOUS_TRANSITION`) are covered as TypeScript unit tests through the engine API. Validation cases may name the level rules they are checked under (`rules: { maxActionsPerRule }`).
