# State and UI

Application state lives in Zustand stores in [`src/state/`](../../src/state/); React components in
[`src/ui/`](../../src/ui/) read them through hooks and change them only through store actions. Every
store is created with `zustand/vanilla`, so the logic is testable without React (the `dom` Vitest
project runs `src/state/**/*.test.ts`). This page shows which store owns what, how the editors share
one model, how navigation works and how a learner moves through a level.

## Store map

The long-lived stores are created once, from the data loaded at start-up, by `initializeAppState` in
[`hooks.ts`](../../src/state/hooks.ts) (see [persistence.md](persistence.md#start-up)). Working
stores (editors, simulations, level sessions) are created on demand by the workspace.

```mermaid
flowchart TD
  subgraph app["AppState (created once, autosaved)"]
    progress["progress<br/>progress.ts"]
    library["level library<br/>level-library.ts"]
    projects["project library<br/>projects.ts"]
    storage["storage controller<br/>storage.ts"]
    workspace["workspace<br/>workspace.ts"]
  end
  subgraph sandboxWs["sandbox workspace (active sandbox project)"]
    sbWorld["world editor"]
    sbProgram["program editor"]
    sbSim["simulation"]
    sbBed["bed (acceptor projects)"]
  end
  subgraph session["level session (one per opened level)"]
    lsProgram["program editor"]
    lsSim["simulation"]
    lsSession["session: selected world,<br/>results, help, guide"]
  end
  workspace --> sandboxWs
  workspace --> session
  sbProgram -->|"automaton changed: discardRun"| sbSim
  sbWorld -->|"world changed: discardRun"| sbSim
  lsProgram -->|"automaton changed: discardRun"| lsSim
  sbProgram -->|"save on change"| projects
  sbWorld -->|"save on change"| projects
  lsProgram -->|"onProgramChange"| projects
  lsSession -->|"markStarted, markCompleted"| progress
  session -->|"reads level"| library
  progress --> storage
  library --> storage
  projects --> storage
```

| Store | File | Owns | Persisted |
|---|---|---|---|
| Progress | [`progress.ts`](../../src/state/progress.ts) | One entry per `(levelId, revision)`; `markStarted`, `markCompleted`, `merge` (never loses a completion), `reset`, `forget`. | IndexedDB `progress` |
| Level library | [`level-library.ts`](../../src/state/level-library.ts) | Built-in levels (read-only, from `content`), custom levels, reference solutions; revision rule; `solvability`. | IndexedDB `levels`, `references` |
| Project library | [`projects.ts`](../../src/state/projects.ts) | Sandbox and level projects by id; active sandbox id. | IndexedDB `projects`, `meta` |
| Storage controller | [`storage.ts`](../../src/state/storage.ts) | Storage mode, save status, write queue, quarantine list, backup time. | `meta` (some fields) |
| Workspace | [`workspace.ts`](../../src/state/workspace.ts) | The active sandbox and one level session per level; reset and retry of a level. | through projects |
| Sandbox | [`sandbox.ts`](../../src/state/sandbox.ts), [`bed.ts`](../../src/state/bed.ts) | World editor, program editor, simulation and, for acceptor projects, the word, alphabet, level rule („Mit Falle“ / „Ohne Falle“) and kind of automaton (`nondeterminism`, PD-079); a pattern project (PD-081) writes a pattern whose automaton is derived, and „Automat bauen“ (`automatonFromPattern`) opens its block automaton as a new acceptor project. | through projects |
| Level session | [`level-session.ts`](../../src/state/level-session.ts) | Program editor, simulation and session state of one level: selected world, results per world, hints shown, help topic, confirmed guide steps, own word. | program through projects; rest in memory |
| Given automaton | [`given-automaton.ts`](../../src/state/given-automaton.ts) | The automaton to convert beside a build task (`acceptor.given`, PD-079): a read-only program editor and an idle simulation of its own, so the marks of the learner's run never show on it; [`GivenAutomaton.tsx`](../../src/ui/learn/GivenAutomaton.tsx) shows it below the task. | not stored |
| Program editor | [`program-editor.ts`](../../src/state/program-editor.ts) | Undo history of the program document (automaton plus layout), selection, last rejection, acceptor context, the level's program rules (`rules`, e.g. one action per rule), offered sensors. | through the owner |
| World editor | [`world-editor.ts`](../../src/state/world-editor.ts), [`test-world-editor.ts`](../../src/state/test-world-editor.ts) | Undo history of a world, tool, cursor, grid. The test-world variant writes back into a custom level; `testWorldEditor` in `hooks.ts` caches one per test world and creates it again when the level holds a world the editor did not write (restored version, replacing import, mode switch, re-added test world). | through the owner |
| Simulation | [`simulation.ts`](../../src/state/simulation.ts), [`runs.ts`](../../src/state/runs.ts) | The current `Run`, speed, clock, step animation frames, direct-control practice copy; for nondeterministic acceptors the run view („Selbst wählen“ / „Alle Läufe“) and the runs tried per word and program; `runs.ts` derives the Lauf-Tabelle, the run to Ja and the marks of graph and table (PD-079). | no |
| Navigation | [`navigation.ts`](../../src/state/navigation.ts) | Current route, synchronised with `location.hash`. | URL |
| Profiles | [`profiles.ts`](../../src/state/profiles.ts) | Profile list, active profile, create, rename, delete, switch. | localStorage |
| Demo | [`guide-demo.ts`](../../src/state/guide-demo.ts) | „Vorführung“ (demo): a throwaway level session that plays a level's guide. | no |
| Small flags | [`onboarding.ts`](../../src/state/onboarding.ts), [`motion.ts`](../../src/state/motion.ts), [`rule-views.ts`](../../src/state/rule-views.ts), [`program-help.ts`](../../src/state/program-help.ts), [`lessons.ts`](../../src/state/lessons.ts), [`guide-bar.ts`](../../src/state/guide-bar.ts) | Onboarding active, reduced motion, the views of acceptor rules – the view chosen, hidden views, views tried and invitations postponed (PD-076, ADR-133), help and lesson "seen" flags, the guide bar's one-line explanation seen (ADR-123). | localStorage via `platform/preferences` |
| Garden style | [`garden-style.ts`](../../src/state/garden-style.ts) | „Garten“ in the settings (PD-068, ADR-130): varieties of rocks and bonsais, decoration level, mirrored bamboo; `WorldView` hands it to the renderer. | localStorage (device) via `platform/preferences` |
| App update | [`app-update.ts`](../../src/state/app-update.ts) | A waiting service worker version and its `activate` function. | no |

Why a workspace object instead of one big store: sessions must survive page changes (a learner can
leave a level and come back to the same debugger position), but each level needs its own program,
simulation and results. The workspace keeps them in a map keyed by level id and wires each one to
the project library, so autosave sees only document changes.

## How the UI reads state

[`hooks.ts`](../../src/state/hooks.ts) is the only bridge between React and the stores:

- **Hooks with selectors** for reactive reads: `useProgramEditor(store, selector)`,
  `useSimulation(store, selector)`, `useLevelSession`, `useLevelLibrary`, `useProgress`,
  `useProjects`, `useStorage`, `useNavigation`, `useProfiles`, `useDemo`, `useAppUpdate` and others.
  Selectors must return stable references; derived values that build new objects are memoised in
  the state module (for example `programReport` and `simulationTrail` use `WeakMap` caches).
- **Accessors** for non-reactive use in event handlers: `levelSession(levelId)`, `sandbox()`,
  `levelLibrary()`, `progress()`, `navigationStore()`, `storageController()`.
- **Use cases** that touch several stores: `resetLearningPath()`, `resetLevel(levelId)`,
  `retryLevelAlone(levelId)` and `watchDemo(levelId)`. The three resets end with
  `storageController().flush()`, so a reload right afterwards cannot bring old data back.

Components receive store handles as props where several instances exist (a level page passes its
session's program and simulation stores to `ProgramPane` and `DebuggerPanel`), so the same
components serve the sandbox, levels, the demo and lesson examples.

## Table and graph edit one model

The transition table ([`TransitionTable.tsx`](../../src/ui/program/TransitionTable.tsx),
[`AcceptorTable.tsx`](../../src/ui/program/AcceptorTable.tsx)) and the state diagram
([`ProgramGraph.tsx`](../../src/ui/program/ProgramGraph.tsx) with
[`SelectionDetails.tsx`](../../src/ui/program/SelectionDetails.tsx)) are two views of one program
editor store ([ADR-009](../decisions/ADR-009-flow-and-table.md)).

```mermaid
flowchart LR
  table["TransitionTable /<br/>AcceptorTable"]
  graph["ProgramGraph +<br/>SelectionDetails"]
  controls["controls.tsx<br/>shared form controls"]
  store["program editor store<br/>DocumentHistory of ProgramDocument"]
  commands["core/automaton-commands.ts"]
  cases["core/rule-cases.ts<br/>one rule per case (PD-046)"]
  report["programReport()<br/>memoised validateAutomaton"]
  access["edit-access.ts<br/>readOnly, locks, „geändert“"]
  table --> controls
  graph --> controls
  table --> access
  graph --> access
  access -->|"readOnly, start, offerSplit"| store
  controls -->|"setCondition, setActionAt, appendAction, splitActions, setTarget, ..."| store
  graph -->|"moveNode, arrange"| store
  store --> commands
  store --> cases
  store --> report
  report --> table
  report --> graph
```

- A `ProgramDocument` is `{ automaton, layout }`. Every edit calls a pure command from
  [`automaton-commands.ts`](../../src/core/automaton-commands.ts); a rejected command (for example
  removing the last state, or selecting „Auf Bambus“ together with „Bambus?“) is kept as `rejection`
  and shown, without changing the document.
- **One rule per case (PD-046, ADR-112).** For panda programs the store uses
  [`rule-cases.ts`](../../src/core/rule-cases.ts): `toggleSensor` splits the rules of the state
  (`splitOnSensor`) or merges them (`mergeOverlaps`), `setCondition` keeps every case covered once
  (`setRuleCondition`), and every successful edit fills open cases of older files with a rule that
  stops (`completeRules`), unless that would break a lock. A new program starts with rule `t1`.
  Acceptors keep their own commands.
- **Action sequences.** `ActionList` in [`controls.tsx`](../../src/ui/program/controls.tsx) shows
  one tile per action, left to right (ADR-115): a chosen tile offers `moveAction`, a change
  (`setActionAt`) and removal, and the tiles slide to their new place; `ActionExtras`
  shows the „+ Aktion“ tile, whose action tiles append one action per tap (`appendAction`), or the split
  hint. Both read `rules.maxActionsPerRule` from the store: in one-action levels the add button
  disappears once the rule has an action, and a longer rule offers `splitActions`
  ([ADR-091](../decisions/ADR-091-action-sequences-and-one-action-level-rule.md),
  [ADR-103](../decisions/ADR-103-editor-and-debugger-after-tester-feedback.md)). `ActionEditor` puts
  both into one wrapping row (the wrappers use `display: contents`), so every rule is one table row
  and whatever a tile or „+ Aktion“ opens appears below the tiles (PD-050). The sensor
  picker locks the chip of the exclusive partner sensor
  ([ADR-092](../decisions/ADR-092-exclusive-blossom-sensors.md)).
- **Undo/redo** ([`document-history.ts`](../../src/state/document-history.ts),
  [ADR-022](../decisions/ADR-022-editor-undo-and-layout.md)) stores whole immutable versions, at most
  `LIMITS.undoHistoryMax` (100). Commits with the same `gesture` key (one drag, one painted stroke)
  merge into one entry. Undo history is per document, never persisted, and independent of the
  simulation history.
- The layout never changes the automaton or its semantic form, so moving nodes keeps test results
  valid. While no node was moved, `layoutOf` arranges the diagram automatically
  ([rendering.md](rendering.md#state-diagram)).
- On phones the table is the main editor and the graph is one tab further
  ([ADR-010](../decisions/ADR-010-mobile-table-first.md)).
- Learning-path levels offer only the sensors introduced so far (`availableSensors`, from
  `sensorsAvailableAt` in [`learn-path.ts`](../../src/state/learn-path.ts)) and hide „Bambus?“ where
  no white blossoms occur. A level's `allowedSensors` takes further sensors away (`offeredSensors`
  in [`level-session.ts`](../../src/state/level-session.ts),
  [ADR-105](../decisions/ADR-105-sensors-a-level-withholds.md)).
- **Read-only and locked programs** (PD-034, [ADR-096](../decisions/ADR-096-start-programs-and-edit-locks.md),
  [ADR-101](../decisions/ADR-101-state-limit-and-split-tool-as-level-options.md)). All program views
  ask one derived object, `useEditAccess` in [`edit-access.ts`](../../src/ui/program/edit-access.ts),
  which reads `readOnly`, `start` and `offerSplit` from the store and wraps `kindEditable`,
  `stateLocked`, `ruleLocked` and `changedTargets` from [`locks.ts`](../../src/core/locks.ts). A
  control is rendered only where the edit is allowed; otherwise the value is text in the same layout
  (`ValueText`, not a disabled control), and a row with text cells carries the whole rule as one
  sentence for screen readers. A read-only program (predict, distinguish) has no editing tools at
  all: no undo/redo, no „Zustand hinzufügen“, no dragging or connecting in the graph; selection and
  the run marks still work. Locks show a lock icon with „gesperrt“ (a badge for a locked state or
  rule, an icon with visually hidden text in a cell locked by kind); locked states fold on phones.
  „geändert“ badges are derived from `changedTargets` on every render and never stored.
  `offerSplit: false` hides „In Einzelschritte aufteilen“. The store still refuses every forbidden
  edit itself; the views only avoid offering it. Without these flags the views render exactly as
  before.

## The debugger works on immutable snapshots

[`DebuggerPanel.tsx`](../../src/ui/simulation/DebuggerPanel.tsx) and
[`SimulationWorldPane.tsx`](../../src/ui/simulation/SimulationWorldPane.tsx) show a run only through
`run.snapshot`, `run.history` and `run.config` (the frozen copy of automaton and world made by
`createRun`). The world pane shows the running snapshot if a run exists, otherwise the practice copy
of direct control, otherwise the read-only base world. Editing the program while a run exists
discards the run (`discardRun`), so the debugger starts over and what it shows always belongs to the
current program ([ADR-053](../decisions/ADR-053-world-read-only-during-a-run.md),
[ADR-103](../decisions/ADR-103-editor-and-debugger-after-tester-feedback.md)). The active rule
is highlighted in table and graph from `snapshot.lastStep`. The history slider calls `jumpTo`; on the
last step of a finished run it gets `run.end` back, so the dock shows the end status and disables
„Einzelschritt“ and „Start“ ([simulation.md](simulation.md#run-status)). In a level the dock also gets
the shown world's stored result (`currentWorldResult`) and, once the run has ended, shows
`levelVerdict(result)` instead of the run status; its details (state, rule, sensors, actions, history)
wait behind „Mehr“ ([ADR-117](../decisions/ADR-117-debugger-bar-states-the-level-verdict.md)).
The world pane gets `haltMood` from `LevelStage`, so the panda is sad after a missed goal
([ADR-119](../decisions/ADR-119-sad-pose-and-halt-mood.md)).

For every acceptor (PD-086, [ADR-140](../decisions/ADR-140-follow-run-task.md)) the dock adds
[`RunsControls.tsx`](../../src/ui/simulation/RunsControls.tsx) with the
[`RunTable.tsx`](../../src/ui/simulation/RunTable.tsx): one row with one next state per symbol,
and „Ganzer Lauf“, which shows the whole word and makes the column headings call `seek`. The
debugger keeps whether the table is open: its toggle (`RunTableToggle`) sits in the control row
for every acceptor (PD-092, PD-097), and with one next state per symbol the part below the bar
stays hidden until the table opens. For a
nondeterministic acceptor (PD-079, [ADR-135](../decisions/ADR-135-nondeterministic-acceptors.md))
it also has the switch „Selbst wählen“ / „Alle Läufe“ (`setRunView` starts over), the step log and
the choice card that passes the learner's choice to `choose` – the engine waits in
`snapshot.choices` and never guesses. A run started with „Start“ plays on after the choice; the
store remembers that until „Pause“, „Einzelschritt“, „Schritt zurück“, „Stopp“ or a reset (PD-097). Table and graph read `runMarks(run)` from
`state/runs.ts`: every current state, every rule taken in the last step, the lit path (the run to Ja
after „Ja“, or the run chosen so far) and the rules to choose from. In a „Was passiert?“ level the
dock stays hidden until „Prüfen“ (ADR-104) unless the level sets `acceptor.tryRuns`: then
`debuggerHidden` lets it show while answering, and `runViewLocked` disables the other view of the
switch until the run is unlocked.

„Mitlaufen“ ([`FollowRun.tsx`](../../src/ui/learn/FollowRun.tsx), PD-085, ADR-140) keeps the dock
hidden until every word is done. The session's `checkFollow` stores the checked columns
(`followChecked`) and seeks the simulation to the last right column, so the graph shows where the
runs are. `LevelPage` passes the hint arrows (`followHintIds`) and `pick` (a tap on a state ticks
it in the open cell, `toggleFollowState`) to the graph through `ProgramPane`.

„Lauf finden“ ([`FindRun.tsx`](../../src/ui/learn/FindRun.tsx), PD-097, ADR-147) keeps the dock
hidden as well until every word is done. The card holds the chosen step and the last mistake as
local state; the session's `chooseRunStep`, `runStepBack` and `nextRun` change the rows in
`answers`, which are saved at once. A run played in the debugger is never a result.

A „Zustandstabelle“ task shows `StateTableCard` ([`StateTable.tsx`](../../src/ui/learn/StateTable.tsx))
or, with `table: 'jumps'`, `JumpTableCard` ([`JumpTable.tsx`](../../src/ui/learn/JumpTable.tsx),
PD-098, ADR-148); both write cells into `answers` and check them with the session's `checkTable`,
which asks `taskTableProgress` whether the table is complete.

## Navigation

There is no router library ([ADR-024](../decisions/ADR-024-navigation-without-router.md)). The route
is a typed union in [`navigation.ts`](../../src/state/navigation.ts); `parseHash` and `formatRoute`
convert between it and `location.hash`, and `syncWithHash` follows browser back and forward. Hash
routing needs no server rewrite rules, which keeps static hosting and the offline shell simple.

| Hash | Route | Page |
|---|---|---|
| `#/` | `home` | `HomePage` |
| `#/learn` | `learn` | `LevelListPage` (path map and custom levels) |
| `#/learn/<levelId>/intro` | `lesson` | `LessonPage` |
| `#/learn/<levelId>/<view>` | `level` (`task`, `table`, `graph`, `debugger`) | `LevelPage` |
| `#/book` | `book` | `BookPage` („Lernbuch“, the book of all introductions) |
| `#/sandbox/<view>` | `sandbox` (`world`, `table`, `graph`, `debugger`) | `SandboxPage` |
| `#/create`, `#/create/<levelId>` | `create`, `editLevel` | `CreateListPage`, `LevelEditorPage` |
| `#/projects`, `#/settings` | `projects`, `settings` | `ProjectsPage`, `SettingsPage` |

An unknown hash shows the home page with a hint (`unknownRoute`). Views are separate routes so that
on narrow screens each view is a page of its own. [`App.tsx`](../../src/ui/App.tsx) maps routes to
pages and loads every page except the home page with `React.lazy`, so PixiJS and React Flow are
fetched only when a workspace opens.

`pageKey(route)` is the route without its view. `App` scrolls to the top whenever it changes, so a
new level, introduction or area starts at the top, while table and graph of one level stay one page
on wide screens ([ADR-102](../decisions/ADR-102-learn-flow-after-tester-feedback.md)). Narrow
layouts additionally reset on every view change (`useScrollTopOnViewChange`).

## Error boundary

[`ErrorBoundary.tsx`](../../src/ui/ErrorBoundary.tsx) catches exceptions while rendering
([ADR-093](../decisions/ADR-093-error-boundary-and-start-failure-screen.md)):

- `App.tsx` wraps the page (inside `Suspense`) in an `ErrorBoundary` whose `resetKey` is the
  formatted route. The boundary remembers on which route it failed; navigating elsewhere clears the
  error, so header, navigation and the other pages keep working.
- `start.tsx` wraps the whole `<App />` in a second boundary, for errors in the shell itself.
- The rescue screen (`ErrorScreen`) offers „Zur Startseite“ (`#/`), „Seite neu laden“ and „Backup
  exportieren“ ([`backup-export.ts`](../../src/ui/backup-export.ts), which flushes and exports
  like the settings page), and shows the message under „Technische Angaben“. `componentDidCatch`
  logs the error and component stack to the console.
- If `bootstrapAppState()` rejects, `start.tsx` renders `ErrorScreen` with `canExport={false}`: no
  stores exist yet, so only reloading is offered.

Boundaries do not catch errors in event handlers or timers; those reach the console and leave the
page as it is.

## Learning flow

```mermaid
flowchart TD
  home["HomePage<br/>ContinueButton (Weiterspielen,<br/>Pfad 2 beginnen), HomePaths"]
  cards["LevelListPage path cards<br/>pathProgress(), chosen path"]
  map["PathMap (one path)<br/>chapters, level stations, book stations,<br/>PandaFinder"]
  suggest["suggestion()<br/>next main station, its path"]
  entry{"levelEntryRoute:<br/>not started and<br/>introduction not seen?"}
  lesson["LessonPage<br/>theory, examples, Probier es aus"]
  demo["Vorführung (demo)<br/>guide played in its own session"]
  level["LevelPage<br/>TaskCard, LevelStage, program, debugger"]
  help["HelpPanel (Hilfe)<br/>topics from helpTopics()"]
  guide["GuidePanel<br/>slim bar, step in the bubble"]
  test["‹Garten› testen<br/>(passing checks the other worlds)"]
  done{"level completed<br/>during this visit?"}
  dialog["LevelCompleteDialog (Geschafft!)<br/>non-modal, after the last animation;<br/>main path first, then bonus branch"]
  pathDone["PathFinished<br/>end of a path: note on the next path,<br/>Zur Startseite"]
  branch["bonus level<br/>branchesOf(), optional"]
  demoDone["DemoDone below the world<br/>Jetzt selbst probieren"]
  alone["TryAlone<br/>if neededMuchHelp()"]

  home --> suggest
  cards --> map
  map --> suggest
  suggest -->|"station"| entry
  map --> entry
  entry -->|"yes"| lesson
  entry -->|"no"| level
  lesson -->|"to the level"| level
  lesson -->|"watch first"| demo
  demo -->|"finished"| demoDone
  demoDone -->|"build it yourself"| level
  level --> help
  help -->|"Ich komme gar nicht weiter"| guide
  level -->|"tutorial, unless guideHidden"| guide
  guide -->|"Anleitung ausblenden"| help
  level --> test --> done
  done -->|"yes"| dialog
  dialog -.->|"optional"| branch
  dialog -.->|"optional"| alone
  dialog -->|"Weiter mit"| map
  done -->|"path finished"| pathDone
  pathDone -->|"Zur Startseite"| home
  done -->|"no"| level
```

- **Path map** ([`PathMap.tsx`](../../src/ui/learn/PathMap.tsx),
  [`path-layout.ts`](../../src/ui/learn/path-layout.ts)) is computed from `learn-path.json` alone;
  introductions are book stations right before their level
  ([ADR-048](../decisions/ADR-048-lessons-on-the-map-book-and-trying-alone.md)). It shows one of
  the paths (PD-078, [ADR-134](../decisions/ADR-134-two-learning-paths.md); path 3 by PD-079): the path cards of
  [`LevelListPage.tsx`](../../src/ui/learn/LevelListPage.tsx) choose it; without a choice it is the
  path of the suggested station. The choice is a module variable, so it holds while the app is open
  and is never stored. `pathProgress()` in `suggestion.ts` counts each path for the cards, the
  start page and the completion dialog.
- **End of a path.** When every main level of a path is completed by the level just solved,
  `LevelCompleteDialog` shows `PathFinished` instead of „Weiter mit …“: the celebration from
  `learn-path.json`, a note on the next path while it is not started (no link into it) and
  „Zur Startseite“. `nextMainLevel` never crosses into the next path.
- **Suggested station.** [`suggestion.ts`](../../src/ui/learn/suggestion.ts) decides where the panda
  waits: the first main level not completed, or its unread introduction, across both paths in
  order – so path 1 comes first while it is open. The map of its path marks it, and
  [`ContinueButton.tsx`](../../src/ui/ContinueButton.tsx) on the start page links to it through
  `levelEntryRoute`. [`PandaFinder.tsx`](../../src/ui/learn/PandaFinder.tsx) scrolls the map to it once
  and shows „Zu meinem Panda“ while it is out of view
  ([ADR-121](../decisions/ADR-121-one-suggestion-for-start-page-and-map.md)).
- **Introductions** ([`LessonPage.tsx`](../../src/ui/learn/LessonPage.tsx),
  [`lessons.ts`](../../src/state/lessons.ts)) come before a level that brings new terms, controls, a
  new view of acceptor rules or a changed level rule ([ADR-046](../decisions/ADR-046-lessons-before-levels.md)). The first visit leads
  through the page (`levelEntryRoute`); later visits open the level, whose task card links back.
  Examples are real program editors that are never saved; they start read-only and play
  themselves in their own small garden (`createLessonExample(…).loop()`, only while on screen), and
  „Selbst ausprobieren“ makes them editable ([ADR-113](../decisions/ADR-113-introduction-examples-play-themselves.md)).
  Each section shows its core sentences; `more` and the terms sit behind „Mehr lesen“ (PD-048).
- **„Hilfe“** ([`HelpPanel.tsx`](../../src/ui/learn/HelpPanel.tsx)) offers questions chosen by
  `helpTopics()` in [`core/help.ts`](../../src/core/help.ts): the task in other words, a tip, the next
  step, why a test failed, what an error means, how to build a program
  ([ADR-047](../decisions/ADR-047-one-help-and-three-ways-in.md)).
- **Guides** ([`GuidePanel.tsx`](../../src/ui/learn/GuidePanel.tsx)) point at elements marked with
  `data-guide` attributes (`guideTargetKey`). The current step is computed from the program
  (`currentGuideStep`); while testing, `runHint` replaces it with "watch", "resume", "debug",
  "step" or "other world" ([ADR-041](../decisions/ADR-041-step-by-step-guides.md),
  [ADR-116](../decisions/ADR-116-other-test-worlds-checked-by-themselves.md)). A running guide is a
  slim bar (`GuidePanel` with `bar`); the step and its buttons stand in the bubble at the control
  (`GuideHighlight`). `HelpPanel` keeps the fold per visit; the bar's explanation is shown once per
  profile ([`guide-bar.ts`](../../src/state/guide-bar.ts),
  [ADR-123](../decisions/ADR-123-slim-guide-bar.md)). Action steps
  address one position of a rule's action sequence (`action-<state>-<rule>-<index>`).
- **Demo** (`watchDemo` → [`guide-demo.ts`](../../src/state/guide-demo.ts)) creates a separate
  level session with a throwaway progress store and drives it with the real editor commands
  (`followGuideStep`). While it plays, the level page shows the demo's session; the learner's own
  session is untouched ([ADR-086](../decisions/ADR-086-demo.md)). When no step is left the demo store
  is `finished`; [`DemoDone.tsx`](../../src/ui/learn/DemoDone.tsx) then shows „Jetzt selbst
  probieren“ below the world, where the learner watched the test
  ([ADR-102](../decisions/ADR-102-learn-flow-after-tester-feedback.md)).
- **Guide levels** show the tutorial card unless the learner hid it: the level session's
  `guideHidden` (`hideGuide`, `showGuide`) switches [`HelpPanel.tsx`](../../src/ui/learn/HelpPanel.tsx)
  back to the usual „Hilfe“ with „Anleitung zeigen“ ([ADR-102](../decisions/ADR-102-learn-flow-after-tester-feedback.md)).
- **Completion.** [`LevelCompleteDialog.tsx`](../../src/ui/learn/LevelCompleteDialog.tsx) opens only
  when a built-in level becomes completed during the visit, and links to `nextMainLevel`; unsolved
  bonus levels from `branchesOf` follow as an optional box, then `TryAlone` (ADR-102). It opens
  non-modally (`show()`) beside the world once the last step's animation and a short pause are over
  (`celebrationDelayMs`, [ADR-126](../decisions/ADR-126-completion-panel-waits-for-the-panda.md)). On
  open it focuses „Weiter mit …“ (or the level list) explicitly, because React ignores `autoFocus` on
  links and `show()` would otherwise focus the first control; Escape closes it and returns the focus.
  [`TryAlone.tsx`](../../src/ui/learn/TryAlone.tsx) suggests solving again alone when
  `neededMuchHelp()` says the learner used strong help at least twice.
- **World height.** On wide screens `LevelStage` sizes the world with
  [`useFitWorldHeight.ts`](../../src/ui/learn/useFitWorldHeight.ts) (the CSS variable
  `--fit-world-height`), so task, world, test bar and dock fit on one screen
  ([ADR-120](../decisions/ADR-120-level-world-fits-the-free-screen-height.md)).

### Testing a world, end to end

```mermaid
sequenceDiagram
  participant UI as LevelStage
  participant LS as level session
  participant Sim as simulation store
  participant Run as simulation/run.ts
  participant LC as level checker
  participant P as progress store
  participant Save as autosave
  UI->>LS: testSelected()
  LS->>P: markStarted(levelId, revision)
  LS->>Sim: reset() then play()
  Sim->>Run: createRun(config) then start(run)
  loop every tick while running
    Sim->>Run: stepForward(run)
  end
  Run-->>Sim: terminal snapshot
  Sim-->>LS: subscription sees a new terminal snapshot
  LS->>LC: checkTestCase or checkWord (headless)
  LC-->>LS: TestCaseResult
  LS->>LS: store result keyed by automatonKey and revision
  LS->>P: markCompleted if every required world passed
  P-->>Save: diff schedules a progress write
```

### Lifetime of a level session

`workspace.levelSession(levelId)` builds a session on the first visit and keeps it until it is
dropped: `resetLevel`, `retryLevel`, `restartWithExample`, `reloadProject`, a change of the level's
task shape in the library, and „Lernpfad zurücksetzen“ (`dropAllLevelSessions`). Dropping calls the
session's `dispose()`, which resets its simulation (the clock stops) and unsubscribes it from the
level library. The library lives as long as the app, so before 2026-11-28 every dropped session,
and every demo session, stayed reachable through that listener
([`workspace.test.ts`](../../src/state/workspace.test.ts)).

### Further task types in the session

The level session is built differently per kind of task (PD-034):

```mermaid
flowchart TD
  open["workspace.levelSession(levelId)"]
  resolve{"start.purpose = continue?"}
  snap["resolveStart: saved snapshot,<br/>else passing program of fromLevel (saved at once),<br/>else start.automaton"]
  type{"taskType(level)"}
  buildS["program editor: saved program or start program;<br/>start + locks gate every edit; offerSplit"]
  predS["program editor read-only with task.program;<br/>answers, checked, revealed, answersChecked; QuestionCard"]
  distS["two read-only editors (program, secondProgram);<br/>word in customWord; DistinguishPane"]
  done["markCompleted: all worlds pass and no openItems /<br/>all questions right / correct comparison"]

  open --> resolve
  resolve -->|"yes"| snap --> type
  resolve -->|"no"| type
  type -->|"build"| buildS --> done
  type -->|"predict"| predS --> done
  type -->|"distinguish"| distS --> done
```

- [`workspace.ts`](../../src/state/workspace.ts) resolves the start of a „Baue weiter“ level
  ([ADR-097](../decisions/ADR-097-start-from-a-previous-level.md)), saves answers with the level
  project, offers `restartWithExample`, and drops an open session when the level's task fields change.
- [`level-session.ts`](../../src/state/level-session.ts) keeps answers, the results of the last check,
  `revealed` and `answersChecked` ([ADR-104](../decisions/ADR-104-one-question-card-and-cells-on-the-world.md)).
  `selectQuestion` makes a question the one being answered and shows its world. „Prüfen“
  (`checkAnswers`) runs only when `allAnswered`, checks every question and then plays the shown world;
  „Ich weiß es nicht – zeig es mir“ (`revealRun`) plays it once, as strong help. `runUnlocked` gates the
  debugger and „Lauf ansehen“; `pickQuestion` says which cell question a tap on the shown world answers.
  Changing an answer drops its old result. Runs of a given program are never recorded as results.
- [`task-authoring.ts`](../../src/state/task-authoring.ts) gives the level editor the checks that need
  runs (`QUESTION_UNDEFINED`, `START_ALREADY_SOLVES`), live answers and the programs to take over; the
  UI must not import `simulation` itself.
- UI: [`QuestionCard.tsx`](../../src/ui/learn/QuestionCard.tsx) (one card with every question; a cell
  question shows only whether a cell is chosen and „Feld im Garten wählen“, which focuses the world),
  [`LevelStage.tsx`](../../src/ui/learn/LevelStage.tsx) (passes `pick` to `SimulationWorldPane`: the
  renderer's `mark` shows the chosen cell, `describePickCell` describes cells without coordinates),
  [`DistinguishPane.tsx`](../../src/ui/learn/DistinguishPane.tsx),
  [`StartBanner.tsx`](../../src/ui/learn/StartBanner.tsx) (kind of task, what may change, origin and
  restart) and [`TaskEditor.tsx`](../../src/ui/create/TaskEditor.tsx) („Art der Aufgabe“ in „Level
  erstellen“).

## Profiles and preferences

Profiles ([ADR-042](../decisions/ADR-042-local-profiles.md)) are not accounts. Each has its own
IndexedDB database; switching flushes the write queue, stores the new active id and reloads the page,
so the stores of two learners never mix ([`profiles.ts`](../../src/state/profiles.ts)). Per-profile
flags (lesson seen, onboarding, help seen) use a key prefix set once at start-up
(`setPreferenceScope`); device flags such as reduced motion are shared. The language
(`pandomat:locale`, [`language.ts`](../../src/state/language.ts)) is a device preference too, because
it must be known before any profile or stored data is opened (PD-066, ADR-128). Details:
[persistence.md](persistence.md#profiles).
