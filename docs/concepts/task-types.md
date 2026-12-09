# Concept: Further task types in Pandomat

**Status:** Accepted by the project owner with every recommendation of section 7.3 (2026-11-26, PD-034); implemented in ADR-096 to ADR-101. Where the implementation differs from a sketch below, the ADRs apply.
**Audience:** project owner (decision), future developers and coding agents (implementation).
**Scope:** Extends the learning content and the level format. No new world objects, sensors or actions. Every task type stays deterministic and is checked by the same engine (ADR-002, ADR-003, ADR-007). A new PD and at least one ADR are required before implementation (section 8).

This concept builds on two decisions of 2026-11-26 that are not yet recorded in the specification:

1. **Action sequences are back.** A rule may again hold a sequence of actions (as in Kara). The sequence runs atomically as one step (PD-005 unchanged: one step = one executed transition). This reverses PD-011. A short chapter before the acceptor chapter uses a **level option that enforces one action per rule**. There learners see that automata with one action per transition are as powerful as automata with sequences: a chain of helper states replaces a sequence, and „In Einzelschritte aufteilen“ ("split into single steps", `splitActions` in `src/core/automaton-commands.ts`) does the conversion automatically. This concept assumes the option is stored as `constraints.actionsPerRule: 1` (section 2.3). If the ADR for the action-sequence decision picks another name, this concept follows it.
2. **Multi-stage tasks are on the backlog** (`docs/development/progress.md`, open item since the acceptor milestone): a level takes over the automaton of a previous level, and only part of it changes. The backlog example is an acceptor level where only the accepting states change.

The structure follows the previous concept [`acceptors-and-languages.md`](acceptors-and-languages.md) (PD-012, ADR-040).

---

## 0. Summary

Today every level asks for the same activity: **build a program from an empty table until all test worlds pass.** This concept proposes five additional task types. They share three building blocks: a given program, edit locks, and questions whose answers the engine computes.

| # | Task type (UI label) | The child … | Checked by |
|---|---|---|---|
| R1 | „Was passiert?“ ("What happens?") | predicts end cell, facing, outcome, state or step count of a given program, or the verdict of a given acceptor, **before** the run | running the given program headless; the answer is never stored, always computed |
| R2 | „Finde den Fehler“ ("Find the bug") | repairs a given program that fails at least one test world | the existing level check plus edit locks |
| R3 | „Ergänze das Programm“ ("Complete the program") | fills the open parts of a partial program; the rest is locked | the existing level check plus edit locks |
| R4 | „Baue weiter“ ("Build on it") | continues the own program of a previous level; only some parts may change (mirror, complement, one-action chains) | the existing level check plus edit locks, relative to a start snapshot stored in the project |
| R5 | „Gleich oder verschieden?“ ("Same or different?") | gets two acceptors and either finds a word on which they disagree, or claims that they always agree | running both acceptors on the word, or a deterministic equivalence check |

Recommended order: shared building blocks with R2/R3 first (the one-action chapter needs them anyway), then R1, R4 and R5 (section 4.3). Rough effort: 19–23 agent days for the first wave of levels, about 2 more for the full list (section 7.1).

---

## 1. Starting point and didactic goals

### 1.1 What a level asks for today

The 49 built-in levels (`src/content/levels/builtin-levels.json`, order in `src/content/learn-path.json`) come in three modes (`LevelMode` in `src/core/types.ts`):

| Mode | Levels | Activity | Check |
|---|---|---|---|
| `direct` | 5 (L10–L14, chapter 1) | steer the panda with buttons, then „Fertig“ ("done") | `checkDirectAttempt` on the steered world |
| `program` | 32 (chapters 2–7, plus L33 and L42) | build a Mealy automaton from an empty program | `checkLevel` → `checkTestCase` against all test worlds |
| `acceptor` | 12 (L34–L41, L43–L46) | build an acceptor from a language description | `checkLevel` → `checkWord` against all example words |

Evidence of the single task type:

- **Every** program and acceptor level starts with an empty program. The `Level` type has no field for a given program (`src/core/types.ts`). The learner never reads an automaton they did not write.
- **Completion** depends only on `results.every(pass)` in `src/simulation/level-checker.ts`. Levels differ only in the world, the goal and the hints.
- **Test worlds are consumed, never designed.** 26 of the 32 program levels have exactly two test worlds. The concept „Testgarten“ ("test garden", a test world) is introduced in L01, but no level asks why a second world is needed or what a good one looks like.
- **Reading programs** happens only in lessons (`src/content/lessons.json`): 29 lessons, 7 sections with an example automaton. Their „Probier es aus“ ("try it") tasks: one changes an action, one adds a state, one renames a state, one switches the view (plus 5 tasks that steer a mini world). None checks what a program *does*.
- **The debugger** (ADR-028) is used only on the learner's own failures. „Warum klappt es nicht?“ ("Why doesn't it work?", ADR-047) exists only after a self-made failure.
- **Acceptor levels** are all "construct from a description". „Eigenes Wort testen“ ("test your own word") exists but never counts. L40's third hint already says „Suche ein Gegenbeispiel“ ("look for a counterexample"), but nothing checks it. `languageSample` („Was dein Automat sagt“, "what your automaton says") is implemented in the checker but used only by tests so far.
- **The way out when stuck** is the staged hints. Their last stage is "almost the solution" (ADR-035). There is no smaller task between "empty program" and "solution".

### 1.2 Gaps

| Skill | Today | Consequence |
|---|---|---|
| Trace and predict a run | only implicitly, while watching the own run | children test by trial and error instead of reasoning |
| Read someone else's program | not practiced | the step from "I wrote it" to "I understand automata" is missing |
| Debug a given program | only own bugs | bug-finding strategies (single step, compare with goal) are not taught on purpose |
| Modify and reuse | never; each level restarts at zero | similar levels (L07 → L09) repeat work instead of showing the shared structure |
| Test design | never | "passed all test worlds" is read as "correct" (PD-003 warns against exactly that) |
| Compare automata, equivalence | never | the one-action chapter and the trap state ("Fangzustand") claim equivalence without letting children check it |
| Termination | step limit only as an error message | „hört nie auf“ ("never stops") is not a concept but a failure |

### 1.3 Didactic goals

The proposed types follow two established sequences from computing education. **PRIMM** is Predict, Run, Investigate, Modify, Make. **Use–Modify–Create** describes the same move from using code to changing it and then making new code. Today's levels cover only *Make*.

| Goal | Kernel statement for children | Task types |
|---|---|---|
| G1 Predict | „Erst überlegen, dann testen.“ ("Think first, then test.") | R1 |
| G2 Investigate and debug | „Ein Fehler hat eine Stelle. Der Debugger zeigt sie.“ ("A bug has a place. The debugger shows it.") | R2, R1 (step and state questions) |
| G3 Modify and reuse | „Ein gutes Programm baut man nicht jedes Mal neu.“ ("You do not rebuild a good program every time.") | R3, R4 |
| G4 Test thinking | „Ein Testgarten ist gut, wenn er einen Fehler zeigt.“ ("A test garden is good if it reveals a bug.") | R2 (bug visible only in test world 2), T5 |
| G5 Equivalence | „Zwei verschiedene Automaten können dasselbe tun.“ ("Two different automata can do the same thing.") | R4 (one-action chapter), R5 |
| G6 Termination | „Manche Programme hören nie auf. Das kann man vorhersagen.“ ("Some programs never stop. You can predict that.") | R1 (outcome question) |

### 1.4 Ground rules for every new task type

1. **Deterministic and visible.** Every check is a pure function of the level, the learner's program or answer, and (for R4) the start snapshot in the project. No hidden test worlds or hidden words (non-goal of v1). Every answer derives from data the learner can see: the given program, the visible worlds, the visible example words.
2. **No scores** (PD-009). No points, stars, timers, attempt counters or "solved at first try". A wrong answer gives feedback and allows another try. Completion stays binary (`completed`, PD-004).
3. **Same engine.** Predictions, repairs and comparisons run through `runToCompletion` (`src/simulation/headless.ts`). There is no second evaluator.
4. **Table-first** (ADR-010, PD-010). Everything works in the transition table with the keyboard. The graph can show the same thing, and graph and table edit one shared model.
5. **Reference per level** (PD-003), adapted per type in section 3. CI proves that every built-in level is well defined and solvable.
6. **Help like today** (PD-017): one „Hilfe“ button; every new level has a retelling in `src/content/task-retell.json`, staged hints, and a lesson page before the first level of each new type (PD-016).

---

## 2. Shared building blocks

The task types share a small set of mechanisms. A level combines them instead of getting a new mode each time.

### 2.1 Mode and task are separate

- `mode` keeps saying **what kind of automaton and world** a level uses: `program` (Mealy), `direct`, `acceptor`.
- A new optional field `task.type` says **what the learner does**: `build` (default, today), `predict` (R1), `distinguish` (R5).
- R2, R3 and R4 are `build` tasks with a **given start program** (2.2). Their check is the existing check. Only the framing differs, so they need no new task type, only a `start.purpose` for labels and help.

Rejected alternative: one new `mode` value per task type. It would multiply the branches in `checkLevel`, the editor and the UI. It would also mix two independent axes: a prediction can be about a Mealy program or an acceptor.

### 2.2 Given start program and edit locks

```ts
// src/core/types.ts (sketch)
export type StartPurpose = 'fix' | 'complete' | 'continue'
export interface LevelStart {
  readonly purpose: StartPurpose
  /** Given program. Required for built-in levels, also as the fallback of `fromLevel`. */
  readonly automaton?: Automaton
  /** R4: take over the learner's program of this level if it passes there (2.5). */
  readonly fromLevel?: string
}

export type EditKind =
  | 'addStates' | 'removeStates' | 'sensors' | 'addRules' | 'removeRules'
  | 'conditions' | 'actions' | 'targets' | 'accepting' | 'jumps' // jumps: ADR-146
export interface EditLocks {
  /** What may change at all; missing = everything. Renaming and graph layout are always allowed. */
  readonly editable?: readonly EditKind[]
  /** Only with a fixed `start.automaton`: these states/rules stay exactly as given. */
  readonly lockedStates?: readonly string[]
  readonly lockedRules?: readonly string[]
}
```

- **Where locks are enforced:**
  - Editor commands (`src/core/automaton-commands.ts`) take the locks as context and refuse forbidden changes. The table shows locked cells as read-only text with a lock icon.
  - The checker verifies the locks again: `locksRespected(start, current, locks)` in a new `src/core/locks.ts`. This also covers imported projects. A violation is the diagnostic `LOCKED_PART_CHANGED` (error, blocks completion, does not block running).
- **Ids are the anchor.** Editor commands keep state and rule ids, so locks compare by id. Locks by id are allowed only with a fixed `start.automaton`. For `fromLevel`, ids come from the learner's own program and are unknown to the author, so only `editable` categories apply.
- **„Level neu beginnen“** ("restart level", ADR-043) restores the start program.
- **Visible changes.** Cells that differ from the start program get a „geändert“ ("changed") badge, derived by comparison and never stored. This helps reading and gives no score.

### 2.3 Level constraints

```ts
export interface LevelConstraints {
  /** One-action chapter (action-sequence decision): rules may hold at most this many actions. */
  readonly actionsPerRule?: 1
  /** Hard state limit of a Knobel level ("Schaffst du es mit zwei Zuständen?"). */
  readonly maxStates?: number
}
```

- `actionsPerRule: 1` makes the existing `MULTIPLE_ACTIONS` diagnostic an error **in this level only**. The editor offers „In Einzelschritte aufteilen“ as today (ADR-037). Everywhere else sequences are valid after the action-sequence decision.
- `maxStates` is a **requirement, not a bonus**. It blocks completion like the open cases of acceptors (`openCasesOf`): „Alle Gärten bestanden. Noch offen: höchstens 2 Zustände (du hast 3).“ ("All gardens passed. Still open: at most 2 states (you have 3).") It does not block running. It is never an extra goal on a normal level, because an optional "second goal" with a checkmark would act like a star (PD-009).
- The available sensors and actions stay in `learn-path.json` (`sensorsAvailableAt`, `actionsAvailableAt`, PD-015, PD-019). They are not duplicated here.

### 2.4 Questions with engine-computed answers

R1 asks questions about a given program on visible worlds or words. The **expected answer is never stored**. The checker computes it by running the given program. Editing a world therefore cannot make an answer key stale.

```ts
export type QuestionKind =
  | 'endCell' | 'endFacing' | 'outcome' | 'endState'
  | 'stateAfter' | 'steps' | 'blossomsLeft' | 'failingWorld'   // Mealy
  | 'verdict' | 'belongs'                                       // acceptor words
export interface Question {
  readonly id: string
  readonly kind: QuestionKind
  /** World or example word the question refers to (ids as in `testCasesOf`). */
  readonly testCaseId?: string
  /** `stateAfter`: step number k (1 … 30). */
  readonly step?: number
}
```

| Kind | German question (sketch) | Answer domain | Defined when |
|---|---|---|---|
| `endCell` | „Auf welchem Feld steht der Panda am Ende?“ ("On which cell does the panda end?") | a cell of the world (chosen on the world, PD-036) | run halts or ends with an error; after an error, the world as rolled back (`game-semantics.md` §6 step 5), so a blocked action sequence leaves the panda where the step began |
| `endFacing` | „Wohin schaut er am Ende?“ ("Where does it face at the end?") | north, east, south, west (shown as up, right, down, left, PD-036) | as `endCell` |
| `outcome` | „Wie endet der Lauf?“ ("How does the run end?") | „hält an“ (halts), „Fehler“ (error), „hört nie auf“ (never stops) | always, see below |
| `endState` | „In welchem Zustand hält er an?“ ("In which state does it stop?") | normal states and „Stopp“ | run halts or errs |
| `stateAfter` | „In welchem Zustand ist er nach Schritt 4?“ ("Which state after step 4?") | normal states and „Stopp“ | run has at least k steps |
| `steps` | „Wie viele Schritte braucht er?“ ("How many steps?") | 0 … `maxSteps` | run halts |
| `blossomsLeft` | „Wie viele Blüten liegen am Ende im Garten?“ ("How many blossoms are left?") | 0 … cells | run halts |
| `failingWorld` | „In welchen Testgärten scheitert das Programm?“ ("In which test gardens does the program fail?") | set of test world ids | always |
| `verdict` | „Was sagt der Automat zu diesem Wort?“ ("What does the automaton say?") | Ja, Nein | acceptor run has a verdict |
| `belongs` | „Gehört das Wort zur Sprache?“ ("Is the word in the language?") | Ja, Nein | always: answer = `expected` of the example word (2.6) |

**„Hört nie auf“ must be proven, not guessed from the step limit.** The world is finite and deterministic. A configuration is (state id, canonical world), so a run either halts, errs, or repeats a configuration. The checker reports „hört nie auf“ only when a configuration repeats before `maxSteps` (cycle detection over canonical configuration keys, ADR-020). If the step limit hits without a repetition, the question is **undefined**. That is the level diagnostic `QUESTION_UNDEFINED`, and the author must raise `maxSteps`. A run that would halt after step 600 can therefore never be marked "never stops".

**Completion:** all required questions are answered correctly. Further rules:

- „Prüfen“ ("check") is enabled only once an answer is entered. It plays the run animated, with the debugger available, and then compares.
- „Ich weiß es nicht – zeig es mir“ ("I don't know – show me") plays the run without an answer.
- If the learner answers a question after its run was shown, the answer still counts. It also counts as strong help for „Nochmal allein versuchen“ ("try again alone", `neededMuchHelp` in `src/core/help.ts`, ADR-048). There is no counter and no score.

**Guessing:** questions with two to four options can be guessed. Levels should therefore lead with large answer domains (cell, step count, state) and use small ones (facing, verdict) as additions. Guessing is not punished, as no help is punished today.

### 2.5 Start from a previous level (R4)

Resolution happens in the `state` layer when a level is opened for the first time, never in `core`:

1. If `start.fromLevel` is set and the learner has a program for that level (`levelProjectFor` in `src/state/projects.ts`) that passes that level's check today, copy it.
2. Otherwise use `start.automaton` and say so: „Dein Programm aus ‹Gerade viele Blüten› fehlt noch. Du startest mit einem Beispielprogramm.“ ("Your program from ‹…› is missing. You start with an example program.")
3. The resolved program is stored as `start` in the level's project (project-v1, optional). Locks and „geändert“ badges compare against this snapshot.
4. The check is `checkLevel(level, automaton, { start })`. It is deterministic in its explicit inputs and does not depend on the progress of other levels.
5. **Escape hatch:** „Mit dem Beispielprogramm neu beginnen“ ("restart with the example program") is always offered. A learner's previous program can pass its example worlds without being fully correct (PD-003, acceptor concept §4.4). Under locks it may then be unfixable here.

`start.fromLevel` is distinct from `sourceLevel`. `sourceLevel` records where a *copied level* came from (PD-002). `fromLevel` names the *didactic predecessor* whose program is reused.

### 2.6 Comparing two automata (R5)

`task.type: 'distinguish'` carries two visible acceptors `programs: [A, B]` with display names. The learner answers either with a word (at most 40 symbols, from the existing word builder) or with „Sie sagen immer dasselbe“ ("they always agree").

- **Word:** run both with the level context (alphabet, stage). The answer is correct when both have a verdict and the verdicts differ.
- **„Immer dasselbe“:** `acceptorsEquivalent(A, B, context)`, a new pure function in `src/core/acceptor-equivalence.ts`. It does a breadth-first search over pairs of states (at most 50 × 50) along the alphabet in canonical order. Missing rules follow `acceptorRules(stage)`: a silent no is an implicit sink. The result is `{ equivalent: true }` or `{ equivalent: false, shortest: Word }`, with the shortest and, among those, first word in canonical order. A wrong claim gets „Es gibt ein Wort mit höchstens n Zeichen, bei dem sie verschieden antworten.“ ("There is a word of at most n symbols on which they differ.") The word itself is not shown.
- The acceptor concept (§6) excludes the product automaton *as a topic for learners*. Here it is only the checker's proof method and is never shown. This still needs an owner decision (Q7).

`belongs` questions (2.4) take their answer from the visible example words of an acceptor level (`expected`). The words stay visible; only the expected verdict is hidden until the learner has answered. This is a quiz on visible data, not a hidden test. The same holds for every R1 answer.

### 2.7 Format: optional fields in schema v1 or schema v2

| Option | Description | Assessment |
|---|---|---|
| S1 | `task`, `start`, `locks`, `constraints` optional in `level-v1.schema.json`; `start` and `answers` optional in `project-v1` | precedent of ADR-035 and ADR-040; possible while 1.0.0 is unpublished. Older release candidates reject such levels with `SCHEMA_VIOLATION` (`additionalProperties: false`), which is a clear failure |
| S2 | schema version 2 with identity migration `migrateLevelV1ToV2` (ADR-012, ADR-021) | required if 1.0.0 is published first; costs migration fixtures for all formats |

**Recommendation:** S1 if this ships before 1.0.0, otherwise S2 (bundled with any other v2 change). Defaults are omitted in canonical form (ADR-020): no `task` means `build`, and no `start` means an empty program. All existing level and automaton hashes therefore stay unchanged.

---

## 3. Catalogue of candidate task types

Each entry lists: learning goal, what the child does, the check, data, engine and checker, UI, reference (PD-003), authoring, effort (agent days, including tests) and risks. The verdict says whether the type is recommended (R), deferred (later) or dropped.

### T1 „Was passiert?“ – predict a run (recommended: R1)

- **Goal:** G1, G6; tracing as the basis of debugging.
- **The child:** sees a given program (read-only table and graph) and a world. A question card above the world asks, for example, „Auf welchem Feld steht der Panda am Ende?“. The child taps a cell, or picks column and row („Spalte 4, Zeile 2“). Then it presses „Prüfen“. *(Superseded after the tester round by PD-036 / ADR-104: all questions on one card, cells only on the world, no coordinates, one „Prüfen“ for all.)* The run plays, and the card says: „Richtig: Feld (4 | 1).“ or „Der Panda steht auf (5 | 1). Schau im Debugger, wo es anders lief.“
- **Check:** 2.4. Answers are computed from the given program; „hört nie auf“ needs a proven cycle.
- **Data:** `task: { type: 'predict', program, questions[] }`; worlds as `testCases` (Mealy) or words in `acceptor.words` (acceptor). Example:

  ```json
  "task": {
    "type": "predict",
    "program": { "startStateId": "S0", "states": [], "transitions": [] },
    "questions": [
      { "id": "q1", "kind": "endCell", "testCaseId": "main" },
      { "id": "q2", "kind": "outcome", "testCaseId": "ohne-felsen" }
    ]
  }
  ```
  (`program` abbreviated; it is a full automaton.)
- **Engine/checker:**
  - New `src/simulation/prediction.ts` with `expectedAnswer(question, program, level)` and `checkAnswers(level, answers)`.
  - Cycle detection in the headless runner as an option (`detectCycles: true`). Off for build levels, so their runs are unchanged.
  - `checkLevel` branches on `task.type`.
- **UI:**
  - Read-only mode for `TransitionTable`, `AcceptorTable` and `ProgramGraph`. It does not exist yet; today only lesson examples show given programs, and they are editable.
  - Question card with answer input per kind, and a cell picker on the world.
  - Phones: the card sits at the top of the world view, and the program is one tab away.
- **Reference (PD-003):** the given program plays the role of the reference. CI runs it on every question world and asserts that every question is defined. It also asserts that option sets contain the answer and that `failingWorld` has at least one failing and one passing world. PD-003 needs an amendment: "for predict levels the reference is the given program".
- **Authoring:**
  - The task type „Was passiert? (vorhersagen)“ in the level editor.
  - The start program is edited with the normal program editor.
  - Per test world: „Frage hinzufügen“ ("add question") with kind.
  - The editor shows the computed answer live („Antwort: Feld (4 | 1)“) and warns about `QUESTION_UNDEFINED`. It also warns about trivial questions (`QUESTION_TRIVIAL`, for example an end cell equal to the start cell; warning only).
  - Self-made predict levels are always „Lösbarkeit bestätigt“ ("solvability confirmed"), because answers are computed.
- **Effort:** 5–6 (core/simulation 1.5, read-only views 1.5, question UI and cell picker 1.5, editor 1).
- **Risks:** guessing on small domains (2.4); runs too long to trace, so a content rule limits question runs to 30 steps except `outcome`; read-only views that drift from the editable ones, so they use the same components with a `readOnly` prop.

### T2 „Finde den Fehler“ – repair a given program (recommended: R2)

- **Goal:** G2, G4.
- **The child:** gets a program „Pandas erster Versuch“ ("panda's first try") that passes the main world but fails test world 2, or that fails right away. The child runs it, debugs, and changes the faulty cell.
- **Check:** the existing `checkLevel` plus `locksRespected`. By default nothing is locked: rewriting everything is allowed, just as any correct solution counts today. Authors can lock states that are certainly right, to focus the search.
- **Data:** `start: { purpose: 'fix', automaton }`, optional `locks`.
- **Engine/checker:** `locks.ts` (2.2); no runtime change.
- **UI:** banner „Dieses Programm hat einen Fehler. Finde ihn!“ ("This program has a bug. Find it!"); „geändert“ badges; „Startprogramm wiederherstellen“ ("restore start program") = „Level neu beginnen“.
- **Reference:**
  - The reference solution passes all required worlds as today, and respects the locks against `start.automaton`.
  - Anti-sham test: the start program **fails** at least one required world.
  - Quality warning when the reference differs from the start in more than three cells, which suggests a rewrite task rather than a bug.
- **Authoring:** „Startprogramm festlegen“ ("set start program"): build it in the editor or take over the program from „Ausprobieren“ ("try out"). Editor errors: `START_ALREADY_SOLVES` (the start program passes all required worlds); info when it already fails the main world.
- **Effort:** 2 (most of it in the shared start/lock work, counted in section 7.1).
- **Risks:** a bug too subtle for age 10 (keep to one cell, and make it visible in one test world); children rewrite instead of reading (acceptable; the badges make the size of the change visible).

### T3 „Ergänze das Programm“ – complete a partial program (recommended: R3)

- **Goal:** G3; bridge between the guide levels (PD-013) and building alone (Use → Modify → Make).
- **The child:** the first state is complete and locked. The second state exists with its sensor, but its rules are missing. The child adds them. Variant „Nur Folgezustände wählen“ ("only pick the next states"): conditions and actions are given and locked; only the targets are open.
- **Check:** as T2.
- **Data:** `start: { purpose: 'complete', automaton }`, `locks: { lockedStates: ['S0'], editable: ['addRules','conditions','actions','targets'] }`.
- **UI:** open cells show „?“ with the accessible name „noch offen“ ("still open"). Locked states are collapsed by default on phones, with a lock icon and the text „gesperrt“ ("locked").
- **Reference:** reference respects the locks; anti-sham test: the start program fails or has incomplete coverage (`INCOMPLETE_COVERAGE`) in at least one required world.
- **Authoring:** in the start program, a lock toggle per state and rule („Zustand sperren“, „Regel sperren“) and a choice of the editable categories.
- **Effort:** 1 on top of T2.
- **Risks:** locks frustrate when the child's idea needs a different structure. Lock only what is didactically necessary, and say in the task text what is open.

### T4 Read and match („Welches Programm passt?“, "Which program fits?") – later

- **Goal:** G1, abstraction: from automaton to behavior and language.
- **The child:** sees two to four read-only programs and one task description, and picks the program that solves it. Acceptor variant „Welche Sprache erkennt er?“ ("Which language does it recognize?"): one acceptor, several descriptions.
- **Check:** Mealy: the option whose program passes all required worlds; a content test asserts that exactly one passes. Acceptor: each description option carries its own visible word list with verdicts; the correct option is the one the acceptor judges consistently, and a content test asserts uniqueness.
- **Data:** a question kind `whichProgram` with `options: Automaton[]` or `options: {description, words[]}[]`.
- **Assessment:** good reading practice, but several programs side by side are hard on phones. With few options, guessing is easy. Most of its value is reached by R1 (`failingWorld`, `verdict`) and R5. **Deferred.**
- **Effort:** 3.

### T5 Counterexample world / test-world design – later (first step inside R1)

- **Goal:** G4: "a good test world reveals a bug".
- **Step 1 (inside R1):** question kind `failingWorld`: „In welchen Testgärten scheitert das Programm?“ ("In which test gardens does the program fail?"). Answering requires a prediction, because running is enabled only after an answer. It is cheap and uses visible worlds.
- **Step 2 (later):** the child builds a world in a restricted world editor (for example only blossoms in one row) that makes two visible programs end differently. The check runs both and compares outcome, final panda, blossoms and bonsais.
- **Why not "a world on which the given program fails the goal":** the goals (`pandaAt`, `blossomAt` …) are tied to coordinates of authored worlds. A world drawn by the child has no goal, so the check would need a judge. Two visible programs avoid hidden judges (same reasoning as 2.6).
- **Effort:** step 1 is in R1; step 2 takes 4–5 (world editor in learn mode, palette restrictions, compare check, phones).
- **Risk:** world editing on phones is cumbersome (ADR-010).

### T6 Fewer states – as a hard constraint only

- **Goal:** economy, abstraction; with sequences back, "fewer states" also means "use a sequence instead of a chain".
- **Proposal:** no optional bonus goal (PD-009). Instead a Knobel level with `constraints.maxStates` (2.3), worded as a task: „Schaffst du es mit einem einzigen Zustand?“ ("Can you do it with a single state?").
- **Effort:** 0.5. **Recommended** as part of the shared building blocks, not as a type of its own.

### T7 Convert between action sequences and one-action chains – inside R4

- **Goal:** G5; the core of the new one-action chapter.
- **The child:** (a) takes over its own program of L16 „Kehrtwende“ (with a sequence after the action-sequence decision). Under `constraints.actionsPerRule: 1` it turns the program into a chain. (b) Answers „Wie viele Schritte braucht das aufgeteilte Programm?“ (R1 `steps`): the effect is the same, the step count differs (PD-005: one step per transition). (c) In reverse, merges a chain of helper states into one rule with a sequence under `maxStates: 1`.
- **Check:** existing check + constraints; for (b) R1.
- **Tools:** whether „In Einzelschritte aufteilen“ is offered in (a) is open (Q5). If offered, (a) becomes one click, and the learning moves to looking at the result and answering (b). A reverse command („Zusammenfassen“, "merge", inverse of `splitActions` for sensorless helper states with one unconditional rule) is possible but would make (c) trivial. Recommendation: none in levels; possibly in the sandbox later.
- **Effort:** content only, once R1 and R4 exist; 0.5 for the constraint.

### T8 Multi-stage tasks „Baue weiter“ (recommended: R4)

- **Goal:** G3, G5; reuse; the owner's backlog item.
- **The child:** opens a level whose program is already there, taken from a previous level (2.5). Banner: „Übernommen aus ‹Durch die Lücke›. Jetzt verläuft die Felsenreihe rechts.“ ("Taken over from ‹…›. Now the rock row runs on the right."). Only the allowed parts are editable.
- **Typical uses:**
  - Mirror: L07 → L09. The reference automata differ only in `rockLeft`/`rockRight` and `turnLeft`/`turnRight`. Locks: `editable: ['sensors','conditions','actions']`, no new states.
  - Extension: L25 „Die dritte Blüte“ → „Die vierte Blüte“, with `addStates` and `targets`.
  - Complement: L37 „Gerade viele Blüten“ → „Ungerade viele Blüten“, with `editable: ['accepting']` (the backlog example).
  - One-action chains (T7).
- **Check:** existing check + locks against the stored start snapshot.
- **Data:** `start: { purpose: 'continue', fromLevel, automaton }` (`automaton` mandatory for built-ins as the fallback; CI asserts it equals the predecessor's reference unless the author sets a different one on purpose), `locks.editable`, optional `constraints`.
- **Complement, a rigorous detail:** flipping the accepting states complements the language only for a **complete** DFA. In stage `classic` (silent no), a missing rule is an implicit rejecting sink, and flipping does not change it. A Knobel level based on L39 („Nur Blüten“, one state, silent no) therefore needs „Fangzustand ergänzen“ ("add trap state", ADR-040) first and the flip second. That makes the purpose of the trap state tangible.
- **UI:** banner with origin and a link to the predecessor; „Mit dem Beispielprogramm neu beginnen“; lock icons as in T3.
- **Reference:** the reference respects the locks against `start.automaton`. CI also checks a property: the predecessor's reference, transformed by the reference edit, passes. The case "learner program passes the predecessor but cannot be fixed under locks" is covered by the escape hatch (2.5), not by CI.
- **Authoring:** „Baut auf Level … auf“ ("builds on level …") as a choice of an own or built-in level of the same `mode`; diagnostic `START_KIND_MISMATCH` for a Mealy predecessor of an acceptor level. Since own levels have no guaranteed predecessor program, `start.automaton` is also required there.
- **Effort:** 3 (state-layer resolution, project field, banner, editor choice).
- **Risks:**
  - Dependency on another level's data. Mitigation: snapshot plus fallback, and every level stays open (PD-008).
  - A learner skipping the predecessor sees a solution of it. Accept with the banner wording (Q4).

### T9 Acceptors: classify words by hand („Gehört es dazu?“) – inside R1

- **Goal:** language as a set (acceptor concept §1.3), before automata.
- **The child:** gets a language description and six to ten words, and sets „Ja“ or „Nein“ for each. „Prüfen“ compares with the expected verdicts of the visible example words (`belongs`, 2.4). Then the build level follows, with the same words.
- **Placement:** a short predict level with `mode: 'acceptor'`, `task.type: 'predict'` and no `program`, or questions of kind `belongs` only. It is not a phase inside a build level; two-phase levels would complicate completion and the help.
- **Effort:** 0.5 on top of R1. **Recommended inside R1.**

### T10 Acceptors: counterexample word – via R5; judge oracle open

- **Goal:** acceptor concept §1.3 point 3: "a counterexample refutes an automaton".
- **Problem:** "find a word on which *this* automaton is wrong" needs the right verdict for an arbitrary word. Sources:
  - (a) A language predicate: excluded, regular expressions are excluded (PD-012, concept §6).
  - (b) A second visible acceptor: that is R5.
  - (c) A **black-box judge** „Die Gärtnerin weiß es“ ("the gardener knows"): an acceptor stored in the level, whose structure is not shown but which answers any word on request. Nothing about the *assessment* is hidden, because the judge can be queried freely. But its structure is hidden data, and children could misread it as a hidden test.
- **Recommendation:** start with (b) in R5. Decide (c) separately (Q8).
- **Effort:** (c) adds 1.5 to R5.

### T11 Acceptors: equivalence of two automata (recommended: R5)

- **Goal:** G5; the trap state and the silent no as "same language, different automaton"; preparation for the one-action chapter's claim.
- **The child:** sees „Automat von Mia“ and „Automat von Ben“ (read-only, side by side on wide screens, as two tabs on phones). It builds words with the existing word builder of „Eigenes Wort testen“, runs both, and finally answers: „Bei diesem Wort sagen sie Verschiedenes“ ("on this word they differ", using the current word) or „Sie sagen immer dasselbe“.
- **Check:** 2.6.
- **Data:** `task: { type: 'distinguish', programs: [A, B], names: ['Mia', 'Ben'] }`, plus `acceptor.alphabet` and `acceptor.stage`. `acceptor.words` is empty; validation relaxes `NO_MAIN_TEST_CASE` for distinguish levels. For stages 1–3, both programs must be complete (content test). Otherwise a missing rule ends a run with an error and no verdict.
- **Engine:** `acceptorsEquivalent` in `core` (no world needed: an acceptor transition is determined by state and symbol). A property test cross-checks it against brute force over all words up to length 8 via `runToCompletion`.
- **Reference:** a stored answer in `fixtures/levels/seed-reference-automata.json` (new entry kind `answer: { word } | 'same'`). CI verifies it with both methods.
- **Authoring:** pick two acceptors from own sandbox projects, or build them in the editor; the editor shows live: „Die beiden sind gleich“ or „Kürzestes Wort mit Unterschied: Blüte, Blüte, Blüte“.
- **Effort:** 3.
- **Risks:** with few states, the shortest distinguishing word is easy to find by trying short words. That is fine; the „immer dasselbe“ case is the deeper one.

### T12 Construct an acceptor from a language description – exists

This is today's acceptor level (PD-012). **Dropped** as a new type.

### T13 Complement and union of languages – complement via R4, union dropped

- **Complement:** R4 with `editable: ['accepting']` (T8), including the trap-state subtlety.
- **Union/intersection:** the product construction is excluded as a learner topic (acceptor concept §6). L46 „Zweimal gerade“ already is an intersection, built by hand. A union level built by hand („mindestens eine weiße *oder* gerade viele rosa“) is possible as a normal build Knobel level. It needs no new type. **Dropped as a type.**

### T14 Parsons-style arranging of rules – merged into R3

Parsons problems ask learners to *order* given lines. Rules of an automaton have **no order** (PD-006: no priorities; order is display only). The remaining part is assigning given rules to states and picking targets. That is R3 with the variant „Nur Folgezustände wählen“ or with rule cards in a pool state. **Dropped as a separate type.**

### T15 Explain in words – no checked type

Free text cannot be checked deterministically. Multiple-choice explanations are T4. **Proposal:** no level type. Optionally a lesson section „Denk nach“ ("think about it") with a question and „Antwort zeigen“ ("show answer"). It is not checked, not stored and not counted, so it is a working control, not dead UI (Q9).

### T16 Name the states by meaning – dropped

„Gib den Zuständen sinnvolle Namen“ ("give the states meaningful names") cannot be checked. Matching given meanings to states („Welcher Zustand merkt sich ‚eine Blüte gesehen‘?“, "which state remembers …") is checkable, but it is a T4 variant with little gain over R1 `stateAfter`. **Dropped.**

---

## 4. Recommendation

### 4.1 First task types

1. **R1 „Was passiert?“** (T1 with T9 and T5 step 1): the largest gap (predict, trace, termination), with no learner editing.
2. **R2 „Finde den Fehler“** (T2): debugging on purpose, test thinking.
3. **R3 „Ergänze das Programm“** (T3): the missing step between guide level and building alone.
4. **R4 „Baue weiter“** (T8 with T7 and complement): the owner's backlog item and the backbone of the one-action chapter.
5. **R5 „Gleich oder verschieden?“** (T11): equivalence, counterexamples, trap state = silent no.

Cross-cutting: `constraints` (`actionsPerRule`, `maxStates`) as level options (2.3).

### 4.2 Placement in the learning path

The level ids are proposals (next free numbers after L49). **Note (2026-11-26):** since this concept was written, L50–L53 are taken by the chapter „Eine Aktion pro Regel“ (PD-032) and the level option is called `maxActionsPerRule` (ADR-091); the proposed levels get the next free numbers (from L54) when they are built. "Main" levels are on the main path; Knobel levels branch off (ADR-035). Existing worlds are reused wherever possible. Every proposal must pass the content tests of section 5.7 before it is built; the bug ideas below are to be verified then.

| Chapter | After | Proposed level | Type | Content | Main/Knobel |
|---|---|---|---|---|---|
| 2 Erste Programme | L16 | `L50-was-passiert` „Was passiert?“ | R1 | L16 world; given one-rule program with the sequence turn, turn, move, move, pick. Questions: `endCell`, `endFacing`; second world with a rock in the way: `outcome` = Fehler | main |
| 2 | L01 | `L51-hoert-er-auf` „Hört der Panda auf?“ | R1 | L01 program and worlds plus a world without rock: the panda circles the torus row forever (cycle of length 5 in the 5 × 3 world). New term „Endlosschleife“ ("infinite loop") | main |
| 3 Blüten | L17 | `L52-loch-in-der-reihe` „Das Loch in der Reihe“ | R2 | L17 worlds; start program stops at `rockFront` without planting (off by one) | main |
| 3 | L03 | `L53-der-versteckte-fehler` „Der versteckte Fehler“ | R2 | L03 worlds; start passes the main world, fails test world 2 („Warum gibt es zwei Testgärten?“) | Knobel |
| 4 Bonsai | L49 | `L54-ergaenze-bonsai` „Ergänze: Bonsai suchen“ | R3 | L08 worlds; state „Blüte suchen“ given and locked, state „Bonsai suchen“ with its sensor but without rules; L08 then is "make" | main (before L08) |
| 5 Wege | L07 | **L09 „Spiegelbild“ becomes R4** | R4 | from L07; `editable: sensors, conditions, actions`; revision 1 → 2 | main (existing) |
| 5 | L21 | `L55-wo-scheitert-es` „Wo scheitert es?“ | R1 | a given detour program that stops after the first rock, on one L21 world and the L22 slalom worlds: `failingWorld` | Knobel |
| 6 Zählen | L25 | `L56-die-verflixte-dritte` „Die verflixte dritte Blüte“ | R2 | L25 worlds; the bug shows only where blossoms lie side by side (test world with adjacent blossoms) | main |
| 6 | L28 | `L57-spur-lesen` „Spur lesen“ | R1 | L28 program and world: `stateAfter` at step 3 and step 6, `endFacing` | main |
| 6 | L25 | `L58-die-vierte-bluete` „Die vierte Blüte“ | R4 | from L25; `addStates`, `targets` | Knobel |
| 7 Labyrinthe | L30 | `L59-die-insel` „Die Insel“ | R1 | right-hand-rule program of L29/L30 in a maze where the blossom lies next to an island: `outcome` = hört nie auf | Knobel |
| new: one action per rule | – | `L60-in-einzelschritte` „In Einzelschritte“ | R4 + T7 | from L16; `actionsPerRule: 1` | main |
| new | L60 | `L61-wie-viele-schritte` „Wie viele Schritte?“ | R1 | same task as sequence program and as chain: `steps` twice („gleiche Wirkung, mehr Schritte“, "same effect, more steps") | main |
| new | L61 | `L62-zusammenfassen` „Zusammenfassen“ | R4 + T6 | start = L21 reference chain (8 states); `maxStates: 1`; no `actionsPerRule` (reverse direction) | Knobel |
| 8 Wörter und Sprachen | L33 | `L63-von-hand` „Ja oder Nein? Von Hand“ | R1 (`belongs`) | language of L34 („beginnt mit Blüte“) with its words; L34 then builds | main |
| 8 | L36 | `L64-was-sagt-er` „Was sagt der Automat?“ | R1 (`verdict`) | a 3-state acceptor for "number of blossoms divisible by three" (no spoiler of a later level); six words | main |
| 8 | L37 | `L65-ungerade-viele` „Ungerade viele Blüten“ | R4 | from L37; `editable: accepting` (complement) | main |
| 8 | L39 | `L66-umdrehen-mit-falle` „Umdrehen mit Falle“ | R4 | from L39; complement „mindestens eine Lücke“ needs a trap state first | Knobel |
| 8 | L40 | `L67-gleich-oder-verschieden` „Gleich oder verschieden?“ | R5 | L40 reference versus "at least two" (`z2` loops on a blossom): word with three blossoms | Knobel |
| 8 | L67 | `L68-zwei-wege-zum-nein` „Zwei Wege zum Nein“ | R5 | L39 (one state, silent no) versus the same language with an explicit trap: „immer dasselbe“ | Knobel |
| 9 Bunte Beete | L44 | `L69-fehler-im-bunten-beet` „Der Fehler im bunten Beet“ | R2 | L44 start without the rule „leer“ in „nach Weiß“: the silent no hides the bug (acceptor concept §7.2) | main |
| 9 | L43 | `L70-keine-weisse` „Keine weiße dabei“ | R4 | from L43; `editable: accepting` | Knobel |

The full list adds 21 levels (12 main, 9 Knobel) and converts one (L09), growing the path from 49 to 70 levels. A **first wave** with one main level per type and chapter is enough to judge the didactics: L50, L51, L52, L54, L56, L57, L60, L61, L63, L65, L67 (11 new levels) plus the conversion of L09. Alternatively, some existing build Knobel levels could be replaced instead of adding (Q3).

The new one-action chapter is defined by the action-sequence decision; L60–L62 are this concept's proposal for its content. Chapter 2 itself changes with that decision (L47 currently says „Jede Regel macht nur eine Aktion.“, "each rule does only one action"). The levels above assume the revised chapter 2.

### 4.3 Migration order

Each stage is a vertical, shippable slice with tests, conventional commits and a `progress.md` entry (AGENTS.md).

1. **Stage A – start program, locks, constraints.** Core `locks.ts`, `LevelStart`, `LevelConstraints`, `LOCKED_PART_CHANGED`, `START_ALREADY_SOLVES`, `TOO_MANY_STATES`; read-only cells in table and graph; schema fields (S1/S2). Content: L52, L54, L56, L69. Needed by the one-action chapter in any case (`actionsPerRule`).
2. **Stage B – questions.** `prediction.ts`, cycle detection, question card, cell picker, read-only program views. Content: L50, L51, L57, L61, L63, L64.
3. **Stage C – start from a previous level.** State-layer resolution, project field `start`, banner, escape hatch; L09 revision 2. Content: L60, L65 (and the Knobel levels).
4. **Stage D – two acceptors.** `acceptor-equivalence.ts`, distinguish view, stored answers in the reference fixtures. Content: L67, L68.
5. **Later, each with its own decision:** T5 step 2 (counterexample worlds), T4 (matching), T10(c) (judge oracle).

---

## 5. Changes per layer

All changes respect ADR-019. `core` and `simulation` stay framework-free (`tsconfig.core.json`) and deterministic.

### 5.1 `core`

- `types.ts`: `LevelTask` (`type`, `program`, `programs`, `names`, `questions`), `LevelStart`, `EditLocks`, `EditKind`, `LevelConstraints`, `Question`, `QuestionKind`, `PredictionAnswer` (tagged union per kind); `Level` gets optional `task`, `start`, `locks`, `constraints`. `taskType(level)` = `level.task?.type ?? 'build'`, like `levelMode`.
- `locks.ts` (new): `locksRespected(start, current, locks): Diagnostic[]`, `editAllowed(kind, target, locks)` for the editor commands.
- `automaton-commands.ts`: every command takes an optional lock context and returns the unchanged automaton plus a refusal for forbidden edits (no exceptions, coding guidelines §4). `splitActions` stays as it is; its availability per level is a UI decision (Q5).
- `automaton.ts`: validation context gets `constraints`; `MULTIPLE_ACTIONS` only with `actionsPerRule: 1` (the action-sequence ADR may already do this); `TOO_MANY_STATES` as a completion blocker, analogous to `openCasesOf`.
- `acceptor-equivalence.ts` (new): `acceptorsEquivalent(a, b, context)` (2.6); uses `acceptorRules(stage)`, never the stage directly (AGENTS.md).
- `level.ts`: `validateLevel` checks the new fields: question references (`QUESTION_TEST_CASE_MISSING`), locks only with a start program, ids in `lockedStates`/`lockedRules` exist (`LOCK_TARGET_MISSING`), `distinguish` only with `mode: 'acceptor'`, exactly two programs and no example words (`NO_MAIN_TEST_CASE` relaxed), `fromLevel` not equal to the level's own id.
- `guide.ts`: new `GuideTarget` kinds `question`, `answer`, `check` and new `GuideCheck` types `answered` and `answerCorrect`, so guides and the demo (PD-015) can lead through a predict level. Every new control a guide points to gets a `data-guide` key (AGENTS.md).
- `help.ts`: `HelpSituation.task` selects the `howto` text (2.4); `HelpUsed.strong` also counts answers shown before being answered (ADR-048).
- `lesson.ts`: `LessonCheck` gets `prediction` so a lesson's „Probier es aus“ can include a single question about its example.

### 5.2 `simulation`

- `headless.ts`: option `detectCycles` (canonical configuration keys); result status `haltedNormally` | `error` | `stepLimitExceeded` stays, with an extra `cycle: { from, length }` when detected. Off by default, so existing runs and goldens are unchanged.
- `prediction.ts` (new): `expectedAnswer`, `checkAnswers`.
- `level-checker.ts`: `checkLevel(level, input, context?)` branches on `taskType`. `input` is the learner's automaton (`build`), the answers (`predict`) or the distinguish answer (`distinguish`). `LevelCheckResult` gets `openItems?: Diagnostic[]`, a generalization of `openCases` that includes locks and `maxStates`. `completed` is computed only here (single source of truth).
- `history.ts`: unchanged. The debugger of a predict level replays the given program on snapshots (ADR-028).

### 5.3 `state`

- `level-session.ts`: answers per question, `revealed` set, `checkAnswer(questionId)`, `revealRun(questionId)`; the distinguish word reuses `customWord`.
- `workspace.ts`: start resolution for `fromLevel` (2.5); `resetLevel` restores the start program and clears answers.
- `projects.ts`: project fields `start` and `answers` (optional); `levelProjectFor` unchanged.
- `program-editor.ts`: lock context from the level; `readOnly` for predict and distinguish levels.

### 5.4 `ui`

| Area | Change |
|---|---|
| `TransitionTable`, `AcceptorTable`, `ProgramGraph` | `readOnly` prop (no editing controls, same layout); locked cells as text with lock icon and „gesperrt“; open cells „?“; „geändert“ badge |
| new `learn/QuestionCard.tsx` | question text, answer input per kind, „Prüfen“, „Ich weiß es nicht – zeig es mir“, result text; one card per question with a stepper „Frage 2 von 3“ |
| new `simulation/CellPicker` | tap on the world (pointer) and a keyboard alternative (2 selects „Spalte“, „Zeile“, or arrow keys on a focusable grid overlay); since PD-036 only the tap and the arrow keys on the focusable world |
| new `learn/DistinguishPane.tsx` | two read-only acceptors, word builder from `WordList.tsx`, both verdicts side by side, the two answer buttons |
| `TaskCard`, `LevelPage` | banner per `start.purpose`, origin link for R4, „Mit dem Beispielprogramm neu beginnen“ |
| `HelpPanel` | type-specific `howto`; „Warum stimmt meine Antwort nicht?“ ("why is my answer wrong?") after a wrong prediction, leading into the debugger like „Warum klappt es nicht?“ |
| `StageIntro` | „Neu in diesem Level“ when the task type changes along the path, like the help stage change of acceptors |
| `PathMap`, `BookPage` | an icon per task type next to the level (predict: magnifier, fix: wrench, complete: puzzle piece, continue: arrow, distinguish: scales); the accessible name includes the type („Level 12: Das Loch in der Reihe, Finde den Fehler, offen“) |

### 5.5 Level editor (`ui/create`)

- „Lösungsweg“ ("way to solve") gets „Was passiert? (vorhersagen)“ and „Gleich oder verschieden? (Akzeptor)“. The build ways get a section „Startprogramm“ with purpose, „Baut auf Level … auf“ and locks.
- Questions per test world or word, with the live computed answer.
- „Einschränkungen“ ("constraints"): „höchstens eine Aktion pro Regel“, „höchstens n Zustände“.
- Validation messages as listed in 5.1 and section 3. „Lösbarkeit nicht bestätigt“ (PD-003) applies to build levels as today. Predict levels are confirmed by construction; distinguish levels are confirmed once the editor has computed the answer.
- Changing the task type, the start program, locks, questions or constraints after work has begun creates a new revision (ADR-037 rule).

### 5.6 `content`, schemas and i18n

- `builtin-levels.json`, `learn-path.json` (new chapter; concepts `vorhersage`, `endlosschleife`, `gesperrt`, `gleichwertig`), `lessons.json` (one lesson before the first level of each type), `task-retell.json` (every new level), `glossary.json` (new terms „Vorhersage“, „Endlosschleife“, „Fehler im Programm“, „gesperrt“, „gleichwertig“; „Gegenbeispiel“ exists), reference fixtures (references, `answer` entries).
- `fixtures/schemas/level-v1.schema.json` (or v2, 2.7) and `project-v1.schema.json`; `tools/build-schemas.mjs` regenerates the validators.
- `src/i18n/locales/de.json`: `task.type.*`, `task.start.purpose.*`, `question.kind.*`, `question.answer.*`, `question.result.correct` / `.incorrect`, `outcome.halts` / `.error` / `.neverStops`, `lock.locked`, `lock.open`, `lock.changed`, `distinguish.*`, `constraints.*`, and `diagnostic.<CODE>.title/detail` for every new code (existing i18n test). Code identifiers stay English (ADR-013, ADR-023).
- `docs/development/glossary.md`: Vorhersage `prediction`, Frage `question`, Startprogramm `start`, gesperrt `locked`, Einschränkung `constraint`, Endlosschleife `cycle`, gleichwertig `equivalent`.

### 5.7 Tests

- **Golden:** `fixtures/golden/task-cases.json`:
  - every question kind with its expected answer;
  - cycle detection: a torus loop, a loop that changes blossoms, and "halts at step 600 with `maxSteps` 500" → `QUESTION_UNDEFINED`, never „hört nie auf“;
  - lock violations per `EditKind`;
  - constraints;
  - equivalence pairs (equal, different with a shortest word, stage 4 sink).
- **Property tests:** `acceptorsEquivalent` agrees with brute force over all words up to length 8 for random acceptors (at most 4 states, both alphabets). `locksRespected` accepts every sequence of allowed editor commands and rejects every forbidden one.
- **Reference levels** (`tests/golden/reference-levels.test.ts`): references respect the locks. Anti-sham tests: a fix start fails, and a complete start fails or is incomplete. Every predict question is defined. Stored distinguish answers are verified. A continue level's fallback start equals the predecessor's reference.
- **Content** (`learn-path.test.ts`, `task-retell.test.ts`, `lessons.test.ts`): readability (at most 20 words per sentence, mean at most 12, du-form) for questions and banners; every new level has a retelling and at least two hints; question runs at most 30 steps except `outcome`; a lesson exists before the first level of each type.
- **Unit:** schema round trips, canonical hashes unchanged for levels without new fields (ADR-020), start resolution with and without a predecessor program, reset.
- **Architecture:** no new import edges outside ADR-019 (`tests/architecture/module-boundaries.test.ts`); a lint test that no code outside `acceptorRules` compares stage ids (proposed in the acceptor concept §7.2), covering `acceptor-equivalence.ts`.
- **E2E** (`e2e/`): one level per type end to end in Chromium, WebKit and the phone viewport 360 × 800. This includes a keyboard-only predict level with the cell picker, a fix level with a locked cell, an R4 level with and without a predecessor program, and a distinguish level with both answers. Run axe on every new view (Firefox axe exception as in `progress.md`).
- **`tools/validate_bundle.py`:** the independent Python implementation is extended with prediction answers and acceptor equivalence, so the bundle check stays independent of the TypeScript engine.

---

## 6. Accessibility, phones and the help system

### 6.1 Accessibility (PD-010, WCAG 2.2 AA)

- **Read-only programs** are readable with a screen reader: locked and read-only cells are text, not disabled controls (disabled controls drop out of the tab order and are often skipped). Each cell has an accessible name, for example „Regel 2 von ‚Entlang‘: wenn Felsen links nein, dann links drehen, weiter mit ‚Hindurch‘, gesperrt“.
- **Cell picker:** the keyboard path is equivalent to the pointer path. The selected cell is announced with coordinates and contents („Feld (4 | 1): Blüte“), using the existing text alternative of the world (object list).
- **Results** are always text with `aria-live` („Richtig.“ / „Nicht ganz. Der Panda steht auf (5 | 1).“). Color only adds to the text. Lock, open and changed are shown by icon **and** text.
- **Reduced motion:** „Prüfen“ shows the result without animation; the debugger stays available.
- **Touch targets** at least 44 × 44 px, including answer buttons for facing and verdict.
- **Two programs side by side** (R5) become two tabs with names on narrow screens; the word builder stays above both.

### 6.2 Phones (ADR-010)

- Predict levels: the question card is at the top of the world view, so question, world and answer fit in the first screen; the program is one tab away („Programm ansehen“). On a wrong answer, the card offers „Im Debugger ansehen“.
- Fix/complete/continue levels: the table stays the main editor; locked states are collapsed by default and can be expanded.
- No new horizontal scrolling: the cards wrap like the acceptor state cards (progress entry "Akzeptor-Karten").

### 6.3 Help per task type (PD-017, ADR-047, ADR-048)

| Help question | R1 „Was passiert?“ | R2 / R3 | R4 „Baue weiter“ | R5 „Gleich oder verschieden?“ |
|---|---|---|---|---|
| „Was muss ich nochmal tun?“ | retelling: „Lies das Programm. Sag vorher, wo der Panda ankommt.“ | retelling of the bug or gap | retelling naming what may change | retelling: „Finde ein Wort, bei dem die beiden verschieden antworten. Oder sag: immer gleich.“ |
| „Gib mir einen Tipp“ | staged hints: „Geh Regel für Regel durch und zeichne den Weg mit dem Finger nach.“ | staged hints, the last one names the state | staged hints | staged hints; the last one gives the length of the shortest word (computed) |
| „Ich komme gar nicht weiter“ | guide steps if the level has some; else the last hint | a guide step can point at the faulty rule (existing `condition`/`action`/`target` targets) | last hint | last hint |
| „Warum klappt es nicht?“ / „Warum stimmt meine Antwort nicht?“ | after a wrong answer: the answer as text and the way into the debugger, with a frame on „Einzelschritt“ | as today (failed test world) | as today, plus lock violations | after a wrong word: both verdicts; after a wrong „immer gleich“: the length hint |
| „Erkläre den Fehler“ | not offered (the learner does not edit) | as today | as today, including `LOCKED_PART_CHANGED` | not offered |
| „Wie baue ich ein Programm?“ | becomes „Wie lese ich ein Programm?“ ("how do I read a program?") | as today, plus a paragraph on locks | as today, plus a paragraph on the takeover | „Wie vergleiche ich zwei Automaten?“ |

- **Lessons** (PD-016, PD-018): one lesson before the first level of each type, with a motivating lead and a small „Probier es aus“ (for R1, a single question about the lesson's example via `LessonCheck.prediction`). Lessons appear as book stations on the path map as today.
- **Demo** (PD-015): available where a level has a guide. For R1 the demo answers the first question aloud and shows how to trace with single steps. It never changes the learner's answers or progress.
- **„Nochmal allein versuchen“:** for R1, it clears the answers; for R2–R4, it restores the start program.

---

## 7. Effort, risks and open questions

### 7.1 Rough effort (agent days including review and tests)

| Package | Content | Effort |
|---|---|---|
| P0 Decisions | PD and ADR; amend PD-003 (reference per type), PD-004 (completion = all required items), PD-008 (coverage counts build levels only), `level-and-project-model.md`, `diagnostics-and-run-status.md` | 1 |
| P1 Stage A | locks, start program, constraints, diagnostics, read-only and locked cells, schema fields, editor section „Startprogramm“, 4 levels | 4–5 |
| P2 Stage B | prediction, cycle detection, question card, cell picker, read-only views, editor questions, 6 levels, lessons | 6–7 |
| P3 Stage C | start resolution, project field, banner, escape hatch, L09 revision, 3–5 levels | 3 |
| P4 Stage D | equivalence, distinguish view, reference answers, Python counterpart, 2 levels | 3–4 |
| P5 QA and docs | E2E, axe, keyboard check, user guide, `progress.md` | 2–3 |
| **Total** | | **19–23** (first wave of 11 new levels plus L09; the full list of 21 adds about 2) |

### 7.2 Risks

- **Too many kinds of tasks.** Children may lose orientation. Mitigation: one lesson and „Neu in diesem Level“ per type, a type icon on the map, and at most one new type per chapter.
- **Guessing in predict levels.** Mitigation: large answer domains first; runs only after an answer; reveals count as strong help (2.4).
- **Locks frustrate.** Mitigation: lock only what the task is about, and name the open part in the task text.
- **Dependency between levels (R4).** Mitigation: start snapshot in the project, fallback start, escape hatch, all levels open (PD-008).
- **"Never stops" judged from the step limit.** Mitigation: cycle proof only (2.4), with a golden test against the false positive.
- **Hidden-test suspicion** with R5 or a judge oracle. Mitigation: R5 uses two visible automata; the judge needs its own decision (Q8).
- **Read-only views drift from the editors.** Mitigation: the same components with `readOnly`, plus visual baselines for both.
- **Scope creep** toward matching, world counterexamples and oracles. Mitigation: listed as "later, own decision" (4.3).
- **Specification drift.** PD-003, PD-004 and PD-008 speak only of "test worlds" and "reference Mealy automaton". Without amendments, the normative texts contradict the new types (P0).
- **Coupling with the action-sequence change.** Chapter 2 content changes at the same time. Mitigation: build Stage A after the action-sequence ADR, and write L50/L60–L62 against the revised chapter 2.

### 7.3 Open questions for the owner

| No. | Question | Recommendation |
|---|---|---|
| Q1 | Are the five recommended types (R1–R5) the right first set? | yes; T4, T5 step 2 and the judge oracle later |
| Q2 | Predict levels: may „Prüfen“ only run after an answer is entered (with „Ich weiß es nicht – zeig es mir“ as the alternative)? | yes |
| Q3 | Add the new levels (first wave 11 plus L09, full list 21), or partly replace existing build Knobel levels? | first wave added; decide on replacements after a test with children |
| Q4 | R4 without a predecessor program: start with the example program (a solution of the previous level) and say so? | yes, with the banner of 2.5 |
| Q5 | One-action chapter: is „In Einzelschritte aufteilen“ offered in the first conversion level (L60), or only from the second on? | not in L60 (conversion by hand), from L61 on |
| Q6 | Should L09 „Spiegelbild“ become an R4 level (new revision), or should R4 get a new level next to it? | convert L09; the mirror is exactly the point |
| Q7 | May the app check equivalence of two acceptors internally (product search, never shown to learners)? | yes |
| Q8 | Is a black-box judge („Die Gärtnerin weiß es“) acceptable for counterexample words against one automaton? | not now; decide after R5 |
| Q9 | Lesson sections „Denk nach“ with „Antwort zeigen“, without checking? | yes, sparingly |
| Q10 | Format: optional fields in schema v1 (if before 1.0.0), otherwise v2? | yes (2.7) |
| Q11 | Do predict and distinguish levels count for the coverage rules of PD-008 (every action and sensor in a reference)? | no, only build levels |
| Q12 | Order of stages A–D (4.3)? | as proposed; A after the action-sequence ADR |

---

## 8. Decisions needed before implementation

1. **New PD** (next free number after the PD for the action-sequence decision) „Weitere Aufgabentypen“: task types R1–R5 (section 3), ground rules (1.4), completion per type, „hört nie auf“ only with a proven cycle (2.4), locks and constraints (2.2, 2.3), start from a previous level (2.5), placement (4.2), exclusions (T13 union, T14, T15 as a level, T16). It amends PD-003 (reference per type), PD-004 (completion = all required items: worlds, words, questions, distinguish answer) and PD-008 (coverage only from build levels). It confirms PD-009 for the new types (no scores, no bonus goals).
2. **New ADR** „Aufgabentypen als Bausteine: Startprogramm, Sperren, Fragen, Vergleich“: `task` separate from `mode`, the data model of section 2, the checker branches, cycle detection, `acceptorsEquivalent`, module placement per ADR-019, and the format option S1/S2 (ADR-012, ADR-021).
3. **Answers to Q1–Q12** (section 7.3). They can be given briefly by number.
4. Only then code, in the stages of 4.3, with tests, conventional commits and updates of `docs/development/progress.md` (AGENTS.md).
