# Domain model

All domain data is plain, immutable JSON-compatible TypeScript data. The in-memory form and the
serialized form are the same objects; there are no classes with behaviour and no ORM. Types live in
[`src/core/types.ts`](../../src/core/types.ts) (world, automaton, level),
[`src/core/guide.ts`](../../src/core/guide.ts) and [`src/core/lesson.ts`](../../src/core/lesson.ts)
(guides, lessons) and [`src/persistence/documents.ts`](../../src/persistence/documents.ts) (files and
storage records). The JSON schemas in [`fixtures/schemas/`](../../fixtures/schemas/) describe the
same shapes and are the structural source of truth for files
([ADR-021](../decisions/ADR-021-schema-validation-and-migrations.md)).

Why plain data: every change produces a new object, so undo/redo keeps old versions for free, the
debugger can show a frozen snapshot while the learner edits, and "did this change?" is a reference
comparison (`next === previous`) throughout the stores.

## World

```mermaid
classDiagram
  class World {
    +number width
    +number height
    +string topology = torus
    +Panda panda
    +Cell[] rocks
    +Cell[] bonsais
    +Blossom[] blossoms
    +DecorationItem[] decoration
  }
  class Cell {
    +number x
    +number y
  }
  class Panda {
    +Direction direction
  }
  class Blossom {
    +BlossomKind kind
  }
  class DecorationItem {
    +string kind
    +number x
    +number y
    +string variant
  }
  Cell <|-- Panda
  Cell <|-- Blossom
  World *-- "1" Panda
  World *-- "0..*" Cell : rocks, bonsais
  World *-- "0..*" Blossom
  World *-- "0..*" DecorationItem
```

- The grid is a torus: `neighbor()` in [`world.ts`](../../src/core/world.ts) wraps with
  `((n % m) + m) % m` ([ADR-005](../decisions/ADR-005-toroidal-world.md)). Sizes are 3 to 20 per side
  (`LIMITS.worldMinSize`/`worldMaxSize`).
- Only four object kinds are interactive: panda, rocks (rigid), bonsais (pushable, in a pot) and
  blossoms. Blossoms are an independent layer and may lie under the panda or a bonsai. Decoration
  is never checked for occupancy and has no effect on the rules.
- `Blossom.kind` is `pink` (the default, omitted in files) or `white`
  ([ADR-082](../decisions/ADR-082-blossom-kinds.md)).
- There is no inventory: `placeBlossom` always places a pink blossom and consumes nothing
  ([ADR-006](../decisions/ADR-006-unlimited-blossoms.md)).
- `validateWorld` reports size, out-of-bounds, duplicate and overlap errors as diagnostics.

### Sensors and actions

| Sensor id | UI meaning | Domain |
|---|---|---|
| `rockFront`, `rockLeft`, `rockRight` | rock ahead / left / right | yes, no |
| `bonsaiFront` | bonsai ahead | yes, no |
| `onBlossom` | standing on a blossom | yes, no |
| `blossomKind` | „Bambus?“ (which bamboo grows here) | `none`, `pink`, `white` |

`onBlossom` and `blossomKind` ask the same question and are never selected in the same state
(`exclusiveSensorOf` in [`sensors.ts`](../../src/core/sensors.ts), PD-033,
[ADR-092](../decisions/ADR-092-exclusive-blossom-sensors.md)).

Actions are `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom`
([`actions.ts`](../../src/core/actions.ts)). `move` fails into a rock and pushes a bonsai one cell if the cell
behind it is free of rocks, bonsais and the panda, and fails otherwise. `pickBlossom` needs a blossom under the
panda, `placeBlossom` a cell without one. Each failure is a typed `ActionFailure` (`BLOCKED_BY_ROCK`,
`CANNOT_PUSH_BONSAI`, `NO_BLOSSOM_HERE`, `BLOSSOM_ALREADY_PRESENT`).

## Automaton

```mermaid
classDiagram
  class Automaton {
    +AutomatonKind kind = mealy
    +string startStateId
    +AutomatonState[] states
    +Transition[] transitions
  }
  class AutomatonState {
    +string id
    +string name
    +SensorId[] selectedSensors
    +boolean accepting
  }
  class Transition {
    +string id
    +string from
    +string to
    +Conditions conditions
    +ActionId[] actions
  }
  class Conditions {
    +ConditionValue per selected sensor
  }
  class STOP {
    reserved state id
  }
  Automaton *-- "1..*" AutomatonState
  Automaton *-- "0..*" Transition
  Transition *-- "1" Conditions
  Transition ..> AutomatonState : from, to
  Transition ..> STOP : to
```

- **Sensors per state.** Each state selects up to five of the six sensors, never `onBlossom`
  together with `blossomKind` (structure errors `EXCLUSIVE_SENSORS`, `DUPLICATE_SENSOR`); a rule's
  conditions name exactly the selected sensors, each with a value or `any`
  ([ADR-004](../decisions/ADR-004-state-specific-sensors.md)).
- **Determinism.** In every state, rules must not overlap. Missing coverage is a warning in the
  editor, which names one missing case as briefly as possible (`missingCase`, ADR-103), and a
  runtime error (`NO_MATCHING_TRANSITION`) when it happens
  ([ADR-003](../decisions/ADR-003-deterministic-mealy.md)).
- **STOP** is the built-in terminal state (`STOP_STATE_ID = 'STOP'`). It is never stored in
  `states`; rules point to it with `to: 'STOP'`. Reaching it is a normal halt.
- **Actions.** A rule carries an action sequence of 0 to `LIMITS.actionsPerTransitionMax` (20)
  actions that is executed atomically as one step; longer lists are the structure error
  `LIMIT_EXCEEDED`. A program level may allow fewer: `Level.maxActionsPerRule` (usually 1) becomes
  `ProgramRules` through `programRulesOf(level)`, and `validateAutomaton` then reports longer rules
  as `MULTIPLE_ACTIONS` ([ADR-091](../decisions/ADR-091-action-sequences-and-one-action-level-rule.md)).
- **Sensors a level offers.** `Level.allowedSensors` becomes `ProgramRules.sensors`; a state that
  selects another sensor is the error `SENSOR_NOT_AVAILABLE`
  ([ADR-105](../decisions/ADR-105-sensors-a-level-withholds.md)).
- **Acceptor** (`kind: 'acceptor'`) is the same structure with restrictions checked in
  `kindStructureErrors` ([`automaton.ts`](../../src/core/automaton.ts)): every state selects only
  `blossomKind`, every rule's actions are exactly `['move']`, no rule goes to STOP, and `accepting`
  marks the „Ja-Zustände“ (accepting states). `accepting` on a Mealy state is an error.
- **Two-phase validation.** `validateAutomaton(automaton, context, rules)` first checks structure,
  references, conditions, sensor selection and limits; only if that is clean does it check overlap,
  coverage, reachability, duplicate names, the acceptor rules of the level rule and the level's
  program rules. Errors block running,
  warnings do not (PD-006).

## Level, test worlds and success criteria

```mermaid
classDiagram
  class Level {
    +string format = pandomat-level
    +number schemaVersion = 1
    +string id
    +number revision
    +LevelMetadata metadata
    +LevelMode mode = program
    +number maxActionsPerRule
    +SensorId[] allowedSensors
    +LevelRef sourceLevel
    +TestCase[] testCases
    +AcceptorSpec acceptor
    +LevelGuide guide
    +string[] hints
  }
  class LevelMetadata {
    +string title
    +string description
    +number difficulty
    +string story
    +string languageNotation
  }
  class TestCase {
    +string id
    +string name
    +string role
    +boolean required
    +World world
    +SuccessCriterion[] successCriteria.all
    +number maxSteps
  }
  class SuccessCriterion {
    +string type
  }
  class AcceptorSpec {
    +WordSymbol[] alphabet
    +AcceptorStage stage
    +WordEntry[] words
    +Nondeterminism nondeterminism
    +RunView runView
    +boolean tryRuns
    +Automaton given
  }
  class WordEntry {
    +string id
    +WordSymbol[] word
    +Verdict expected
  }
  class LevelGuide {
    +string mode
    +GuideStep[] steps
  }
  class GuideStep {
    +string text
    +GuideTarget target
    +GuideCheck done
  }
  Level *-- LevelMetadata
  Level *-- "0..10" TestCase
  Level *-- "0..1" AcceptorSpec
  Level *-- "0..1" LevelGuide
  TestCase *-- "1..*" SuccessCriterion
  AcceptorSpec *-- "1..63" WordEntry
  LevelGuide *-- "1..*" GuideStep
```

- **Mode** (`levelMode(level)`): `program` (default), `direct` (steer the panda by buttons,
  difficulty 0, [ADR-072](../decisions/ADR-072-direct-control-levels.md)) or `acceptor`.
- **One action per rule** (`maxActionsPerRule`, 1–20, program levels only): a rule of the level's
  programs may hold at most this many actions. `setMode` drops the field for `direct` and `acceptor`
  levels; it belongs to the level semantics.
- **Sensors in this level** (`allowedSensors`, program levels only): the sensors a program may select
  (PD-037). `setAllowedSensors` keeps the order of `SENSORS` and drops the field when all six are
  chosen; `setMode` drops it for `direct` and `acceptor` levels; it belongs to the level semantics.
- **Test worlds.** A program level has one `main` test case and optional `additional` ones; each is
  `required` or not. The same automaton must pass every required world
  ([ADR-017](../decisions/ADR-017-bundled-level-reference-solutions.md), PD-004).
- **Success criteria** (`successCriteria.all`, evaluated by `evaluateCriterion` in
  [`level.ts`](../../src/core/level.ts)): `haltedNormally` (mandatory), `noBlossomsRemaining`
  (optionally per kind), `pandaAt`, `pandaFacing`, `blossomAt` (optionally per kind), `noBlossomAt`
  (ADR-149), `bonsaiAt`.
- **Acceptor levels** store no test cases. `testCasesOf(level)` turns every `WordEntry` into a test
  case whose world is the generated bed (`wordWorld(word)`), so selection, debugger and results
  work as for program levels. The first word is the main word.
- **Alphabet** always contains `none` plus at least one blossom kind, in canonical order
  (`WORD_SYMBOLS = ['none', 'pink', 'white']`).
- **Level rule** (`AcceptorTrap`): `required` („Mit Falle“) or `optional` („Ohne Falle“). It is
  stored as `stage` (`AcceptorStage`, four values kept from the former help stages) and read only
  through `trapOfStage`; what it means is defined only in `acceptorRules(trap)`
  ([`acceptor.ts`](../../src/core/acceptor.ts), ADR-133); see
  [simulation.md](simulation.md#acceptor-runs-and-the-level-rule).
- **Several runs** (PD-079, [ADR-135](../decisions/ADR-135-nondeterministic-acceptors.md)):
  `nondeterminism` (`nextStates` or `jumps`, always „Ohne Falle“) allows several rules for one
  symbol and jumps (`actions: []`, `blossomKind: any`); `runView` (`choose` or `all`, default `all`)
  is the view the debugger starts in; `tryRuns` keeps the debugger of a „Was passiert?“ level open
  while answering, in that view only; `given` is an automaton shown read-only beside the task. The
  rules of a context come from `rulesOf(context)`; see
  [simulation.md](simulation.md#several-runs-nfa-and-ε-nfa).
- **Patterns** (PD-081, [ADR-136](../decisions/ADR-136-patterns.md)): a pattern is a string of
  letters (`L`, `B`, `W`) and `| * ( )`, at most 40 tokens ([`pattern.ts`](../../src/core/pattern.ts)).
  A „Passt das Wort?“ level carries `task.pattern` and its position automaton as `task.program`;
  `writePattern` makes a build task „Muster schreiben“ (the learner's program is a pattern,
  `ProgramDocument.pattern`, its automaton derived); `givenPattern` is a pattern shown read-only
  beside a build task; a distinguish task may carry two `patterns`. See
  [game-semantics.md §5c](../specification/game-semantics.md#5c-patterns-pd-081-adr-136).
- **Guides** ([`guide.ts`](../../src/core/guide.ts), [ADR-041](../decisions/ADR-041-step-by-step-guides.md)):
  `tutorial` guides are always shown, `onRequest` guides answer „Ich komme gar nicht weiter“ (I am
  stuck). A step's `done` check is evaluated against the current program and run, so the guide never
  stores progress except confirmed info steps. Targets and checks of kind `action` carry an optional
  `index` into the rule's action sequence (default 0; the index after the last action adds one;
  `guideTargetKey` gives `action-<state>-<rule>-<index>`). For acceptors (PD-079, the conversions)
  the target `symbolTarget` points at the next state of a state for one symbol and `endOfWord` at its
  end of the word; the checks `symbolTarget`, `accepting` and `stateName` (a name such as „A+B“,
  compared without spaces and case) say when they are done. The check `rule` is done when a state
  has, among its rules, one that reads a symbol – or a jump without reading – to a given state; its
  target is `addRule` („+ Regel“).

### Task types

`mode` says which automaton and world a level uses; the optional `task` says what the learner does
(PD-034, [ADR-100](../decisions/ADR-100-task-type-separate-from-mode.md)). `taskType(level)` is
`build` (default), `predict`, `distinguish`, `findRun`, `stateTable` or `followRun`.

```mermaid
classDiagram
  class Level {
    +LevelStart start
    +EditLocks locks
    +number maxStates
    +boolean offerSplit
    +LevelTask task
  }
  class LevelStart {
    +string purpose
    +Automaton automaton
    +string fromLevel
  }
  class EditLocks {
    +EditKind[] editable
    +string[] lockedStates
    +string[] lockedRules
  }
  class PredictTask {
    +string type = predict
    +Automaton program
    +Question[] questions
  }
  class Question {
    +string id
    +QuestionKind kind
    +string testCaseId
    +number step
  }
  class DistinguishTask {
    +string type = distinguish
    +Automaton[2] programs
    +string[2] names
  }
  class FindRunTask {
    +string type = findRun
    +Automaton program
    +boolean all
  }
  class StateTableTask {
    +string type = stateTable
    +Automaton program
  }
  class FollowRunTask {
    +string type = followRun
    +Automaton program
    +boolean showRuns
  }
  Level *-- "0..1" LevelStart
  Level *-- "0..1" EditLocks
  Level *-- "0..1" PredictTask
  Level *-- "0..1" DistinguishTask
  Level *-- "0..1" FindRunTask
  Level *-- "0..1" StateTableTask
  Level *-- "0..1" FollowRunTask
  PredictTask *-- "1..10" Question
```

- **Build levels with a start program** (`start.purpose`: `fix` „Finde den Fehler“, `complete`
  „Ergänze das Programm“, `continue` „Baue weiter“) begin with `start.automaton` instead of an empty
  program. `continue` also names `fromLevel`, whose passing learner program is taken over
  ([ADR-097](../decisions/ADR-097-start-from-a-previous-level.md)).
- **Locks** ([`locks.ts`](../../src/core/locks.ts), [ADR-096](../decisions/ADR-096-start-programs-and-edit-locks.md))
  compare the program with the start program by state and rule id. `programChanges` names one
  `EditKind` per change; `locksRespected` turns forbidden ones into `LOCKED_PART_CHANGED`.
- **Requirements** (`levelRequirements`): broken locks and more states than `maxStates`
  ([ADR-101](../decisions/ADR-101-state-limit-and-split-tool-as-level-options.md)), a written pattern
  with another language (`PATTERN_LANGUAGE_DIFFERS`, ADR-136) and a conversion that differs from its
  given automaton or pattern on some word (`GIVEN_LANGUAGE_DIFFERS`,
  [ADR-139](../decisions/ADR-139-given-language-check.md)) block completion, never a run. `offerSplit: false` hides „In Einzelschritte aufteilen“.
- **Predict** levels ask questions about `task.program` on their test worlds or example words; the
  answers are computed, never stored ([ADR-098](../decisions/ADR-098-predictions-with-computed-answers.md)).
- **Distinguish** levels are acceptor levels without example words; the learner compares the two
  acceptors ([ADR-099](../decisions/ADR-099-acceptor-equivalence-check.md),
  [`acceptor-equivalence.ts`](../../src/core/acceptor-equivalence.ts)).
- **„Lauf finden“** (`findRun`, PD-079) levels are nondeterministic acceptor levels whose words all
  have a run to Ja; the learner writes a run to Ja for each word of the given `program` into a table,
  one checked step at a time (PD-097, [ADR-147](../decisions/ADR-147-runs-written-into-a-table.md),
  [`run-entry.ts`](../../src/core/run-entry.ts)). With `all` („Finde alle Läufe“, PD-088,
  [ADR-142](../decisions/ADR-142-find-all-runs.md)) every run of every word (two to six each) is a row,
  and the words take their verdict from `program`. The
  predict questions `statesAfter` (the set after `step` symbols, 0 … the word's length),
  `runCount` and `why` („Warum Ja oder Nein?“, PD-089, [ADR-143](../decisions/ADR-143-why-question.md):
  the rule „at least one run“ or „no run“ among four reasons) exist only in nondeterministic levels;
  `why` not in pattern levels.
- **„Zustandstabelle“** (`stateTable`, PD-083, [ADR-138](../decisions/ADR-138-state-table-task.md))
  levels are acceptor levels without example words – nondeterministic, or with one next state per
  symbol, where every row is one state (PD-087, [ADR-141](../decisions/ADR-141-state-table-of-a-dfa.md)); the learner fills in the
  state table of `program` ([`state-table.ts`](../../src/core/state-table.ts): the reachable sets
  breadth first, at most eight rows; columns bamboo first like the rule table, `tableSymbolOrder`,
  [ADR-145](../decisions/ADR-145-state-table-in-rule-order.md)). Saved answers belong to one level
  revision. A row appears once a checked cell reaches its set; a complete
  table completes the level. `acceptor.givenTable` shows the automaton to convert (`given`) as its
  finished table beside a build task. With `table: 'jumps'` (and `givenTable: 'jumps'`) it is the
  „Sprungtabelle“ (PD-098, [ADR-148](../decisions/ADR-148-jump-table.md)): one fixed row per state –
  the states reachable without reading (`r{row}-reach`), the targets of their reading rules per
  symbol without the jumps after reading, and Ja – for a program with jumps; every row is there from
  the start.
- **„Mitlaufen“** (`followRun`, PD-085, [ADR-140](../decisions/ADR-140-follow-run-task.md)) levels
  are acceptor levels whose words take their verdict from `program`; the learner fills in the
  Lauf-Tabelle of each word one column at a time ([`follow-run.ts`](../../src/core/follow-run.ts):
  the set of states per column, the open column, the first mistake with its rule, the hint arrows).
  A word has at most eight symbols. `showRuns` shows the single runs above the open column (several
  next states only). Every word followed to its end completes the level.
- Level projects store the start snapshot of a `continue` level (`start`), the answers of a
  predict level, the cells of a state table, the columns of „Mitlaufen“ or the rows of „Lauf finden“
  (`answers`, at most 64, for the level revision in `level`). `foundRuns` (PD-082) is only read from old
  projects and no longer written (PD-097).

## Lessons and help

A `Lesson` ([`lesson.ts`](../../src/core/lesson.ts)) holds the „Einführung“ (introduction page) of one
level: title, lead, sections with paragraphs, glossary terms, an optional example automaton, a figure
or a small world to steer (`LessonPlay`), and a „Probier es aus“ (try it) task checked by
`lessonTaskDone` or `worldTaskDone`. [`help.ts`](../../src/core/help.ts) decides which questions the
„Hilfe“ (help) panel offers in a situation (`helpTopics`) and whether a learner needed much help
(`neededMuchHelp`). Both are pure and know nothing about React.

## Documents, progress and exchange

```mermaid
classDiagram
  class ProjectDocument {
    +string format = pandomat-project
    +string id
    +string title
    +string updatedAt
    +LevelRef level
    +World world
    +AcceptorBed acceptor
    +Automaton automaton
    +GraphLayout editor.graph.nodes
  }
  class LevelRef {
    +string id
    +number revision
  }
  class ProgressRecord {
    +string levelId
    +number levelRevision
    +string status
    +string completedAt
  }
  class ReferenceSolution {
    +string levelId
    +Automaton automaton
  }
  class BackupDocument {
    +string format = pandomat-backup
    +string createdAt
    +string appVersion
    +ProjectDocument[] projects
    +Level[] customLevels
    +ReferenceSolution[] referenceSolutions
    +ProgressRecord[] progress
  }
  class PackDocument {
    +string format = pandomat-pack
    +string id
    +string title
    +Level[] levels
  }
  class WorldFile {
    +string format = pandomat-world
    +string title
    +World world
  }
  ProjectDocument --> "0..1" LevelRef
  BackupDocument *-- ProjectDocument
  BackupDocument *-- ReferenceSolution
  BackupDocument *-- ProgressRecord
  PackDocument *-- "1..100" Level
  ProgressRecord ..> LevelRef : levelId and levelRevision
```

- **Projects** are the learner's working state. A *sandbox project* has a `world` (or, for an
  acceptor, `acceptor: { alphabet, stage, word }`, and for a pattern also `pattern`, PD-081); a
  *level project* has a `level` reference and only the program. The graph layout is UI data in `editor.graph.nodes`, never part of the automaton
  ([ADR-022](../decisions/ADR-022-editor-undo-and-layout.md)).
- **Progress** is one record per `(levelId, levelRevision)` with status `notStarted`, `inProgress`
  or `completed` ([ADR-018](../decisions/ADR-018-local-learning-progress.md)). Only `inProgress` and
  `completed` entries are kept in memory.
- **Reference solutions** of custom levels are kept outside the level file (PD-003). Built-in
  levels have their reference automata in [`fixtures/levels/`](../../fixtures/levels/), which are
  not shipped ([content.md](content.md)).
- **Backups** contain projects, custom levels, reference solutions and progress. **Packs** contain
  levels only, never progress. Every exchange document has `format` and `schemaVersion`
  ([ADR-012](../decisions/ADR-012-versioned-serialization.md)).

## Identifiers, revisions and hashes

| Item | Rule | Where |
|---|---|---|
| Domain ids (levels, test cases, states, rules, projects, packs) | `ID_PATTERN`: `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, but never a member name of `Object.prototype` (`constructor`, `toString`, …), because stores key records by id ([ADR-095](../decisions/ADR-095-ids-never-name-object-prototype-members.md)); `STOP` is reserved. | [`limits.ts`](../../src/core/limits.ts), `common-v1` schema `$defs.id`, [`navigation.ts`](../../src/state/navigation.ts), `validate_bundle.py` |
| New custom level | `custom-<uuid>` | [`level-library.ts`](../../src/state/level-library.ts) |
| New project | `project-<uuid>` | [`projects.ts`](../../src/state/projects.ts) |
| New state or rule | next free `s<n>` / `t<n>` via `nextId` | [`automaton-commands.ts`](../../src/core/automaton-commands.ts) |
| UUIDs | `crypto.randomUUID`, with a `getRandomValues` fallback outside secure contexts | [`platform/ids.ts`](../../src/platform/ids.ts) |

**Revisions.** A level's `revision` changes when the rules of success change, so progress of an old
revision never silently counts for new rules (PD-004). `levelSemantics(level)` in
[`level-commands.ts`](../../src/core/level-commands.ts) is the canonical form of everything that
decides success (mode, test worlds, criteria, limits, roles, acceptor spec, `maxActionsPerRule`, `allowedSensors`; not
metadata, hints or test-world names, ADR-106).
`editCustom` in [`level-library.ts`](../../src/state/level-library.ts) bumps the revision when that
form changes and progress for the current revision exists; replacing a level on import does the
same. Copies start at revision 1 and record `sourceLevel`.

**Canonical forms** ([`canonical.ts`](../../src/core/canonical.ts),
[ADR-020](../decisions/ADR-020-canonical-serialization-and-hashes.md)): keys sorted by code point,
integers only, `undefined` dropped; rocks, bonsais and blossoms sorted by `(y, x)`; states and rules
sorted by id; sensors in canonical order; default values (`kind: 'mealy'`, `kind: 'pink'`) omitted so
older documents keep their form. The *semantic* automaton form also drops state names.

**Where canonical forms are used:**

- *Result keys.* A test result is valid only for the program and level revision it was computed
  with. `automatonKey()` in [`level-session.ts`](../../src/state/level-session.ts) is the semantic
  canonical JSON of the automaton; renaming a state or moving a node keeps results valid, changing a
  rule invalidates them.
- *Import comparison.* [`import-plan.ts`](../../src/state/import-plan.ts) compares canonical forms to
  tell `identical` from `conflict`, and canonical automata to recognise a level program that already
  exists under another project id ([persistence.md](persistence.md#import)).
- *Exported files* are canonical, indented JSON ([`export.ts`](../../src/persistence/export.ts)).
- *Content hashes* (`sha256:<hex>`) are computed in [`hash.ts`](../../src/persistence/hash.ts) with
  Web Crypto (`automatonHash`, `levelHash`, `worldHash`). They are tested but currently not used by
  the app at run time; the stores key results by the canonical string itself.

## Diagnostics

Every problem is a `Diagnostic` `{ code, severity, target, params }`
([`diagnostics.ts`](../../src/core/diagnostics.ts)). Codes are grouped into runtime, automaton,
world, level, editor and import codes; the target names a file, world, automaton, state, transition,
level, test case or word. The UI never shows ids: [`src/i18n`](../../src/i18n/index.ts) turns codes
and params into German or English text, and `tests/i18n/` checks that every code has a text. The catalogue is
specified in [`diagnostics-and-run-status.md`](../specification/diagnostics-and-run-status.md).
