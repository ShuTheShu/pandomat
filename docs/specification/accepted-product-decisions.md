# Pandomat – accepted product decisions

Status: **Binding / Accepted**  
Applies to: **Version 1 (MVP)**  
Priority: Where this document contradicts older concepts or mockups, this document applies.

*Restructured on 2026-11-26: one decision per PD; split-out decisions have numbers from PD-020; each PD names the ADRs that implement it.*

## PD-001 – Toroidal world edges

*Implemented in ADR-005 and ADR-050.*

- World coordinates are integers with the origin `(0,0)` at the top left. `x` grows to the right, `y` downward.
- Movement and direction-dependent sensor queries use the same wrap function:
  `wrap(x, width) = ((x % width) + width) % width` (likewise for `y`).
- When the panda leaves the right edge, it appears on the left; left to right, top to bottom, bottom to top.
- This also applies to rock and bonsai detection and to pushing a bonsai across an edge.
- The MVP world is at least **3 × 3 cells**, to avoid ambiguous self-overlap when pushing. Larger sizes are allowed and valid.
- A bonsai can only be pushed onto an unoccupied, walkable target cell; a blossom lying there does not block it. Bonsais cannot be pushed as a chain.
- The world editor and the game view must explain the wrap behavior. A visible border must **not** suggest a physical wall. An optional edge indicator is allowed.
- Crossing an edge produces exactly **one** logical simulation step. Animation and path visualization must not change these semantics.
- The topology is stored as `"topology": "torus"` in the world file; other topologies must not be offered in the MVP.

## PD-002 – Level editor for everyone

*Implemented in ADR-016.*

- Anyone can create, edit, try out, save, duplicate, import and export their own levels in a **separate mode „Level erstellen“ (Create level)**. No login, no teacher role, no unlocking required.
- The level editor covers world design, task description, success criteria, several test worlds and a playable preview.
- In the normal learn mode the focus is on tasks and programming; level editor tools are not shown there.
- Bundled levels are read-only. „Als eigenes Level kopieren“ (Copy as own level) creates an editable copy with a new ID; the original stays unchanged.
- In version 1, test worlds are fully visible, can be run individually and can be debugged with the same tools as the main world.
- All test worlds use the same automaton; each test run starts with an unchanged copy of the level world and the automaton.
- In the debugger, test worlds must not be overwritten by accident. The level editor edits definition data; the debugger simulates on snapshots.
- Level and project files stay separate. The learner's solution belongs in the project, not in the level.
- Custom and imported levels must pass the same schema and consistency validation as bundled levels.

## PD-003 – Reference solutions for bundled levels

*Implemented in ADR-017 and ADR-057.*

- **Every** shipped level must have a machine-readable reference Mealy automaton that matches its level revision.
- The reference automaton must pass all required test worlds of the level without changes.
- CI runs these reference automata **headless with the same core engine** as the app.
- *Amended by PD-034:* a „Was passiert?“ (predict) level has no reference: its given program plays that role, and CI proves that every question has a defined answer. A „Gleich oder verschieden?“ (distinguish) level has a stored reference answer (a word or „same“) that CI verifies. A level with a start program has a reference that respects its locks; CI also proves that the start program of a „Finde den Fehler“ (fix) or „Ergänze das Programm“ (complete) level does **not** pass.
- Success requires a regular end in the stop state **and** all success criteria. Simulation errors, timeouts and step limit violations count as failure.
- Every level defines a finite, documented step limit; CI runs must not hang.
- Reference solutions may live in a separate fixture folder; they need not be shown in the learning UI or included in the shipped level pack.
- A change to a level, test world, engine or success criterion must not be accepted if it breaks the reference tests.
- For **custom** levels a reference solution is optional. The editor then explicitly shows „Lösbarkeit nicht bestätigt“ (Solvability not confirmed) and must not claim any proof.
- A reference solution proves that at least one solution exists; it does **not** prove that every possible solution is correct or that the level is didactically good.

## PD-004 – Local learning progress

*Implemented in ADR-018, ADR-031 and ADR-055.*

- Progress is stored **only locally**, preferably in IndexedDB. No login, no cloud service, no telemetry.
- A progress entry is bound at least to `levelId` **and** `levelRevision`; custom copies have their own level IDs.
- Status values: `notStarted`, `inProgress`, `completed`.
- `completed` is only given after a successful run over **all required test worlds**. Manually marking a level as completed is not required in the MVP.
- *Amended by PD-034:* completion means that every required item is done: all required test worlds or example words, no broken lock and no exceeded state limit; in a predict level every question answered correctly; in a distinguish level a correct answer.
- Keep the latest work in the project, separate from level progress. A repeated run must not reset an already confirmed completion of the same revision.
- With a new level revision, the old completion stays traceable but is not silently carried over to the new revision. Shown, for example, as „Neue Version verfügbar – erneut lösen“ (New version available – solve again).
- After reinstalling, clearing app data or changing devices, local progress is not guaranteed without a backup. The UI must state this limit clearly.
- Offer a deliberate export/import as a backup for projects, custom levels **and progress**. An import never silently overwrites existing data; conflicts are shown and resolved.
- Progress data is separate from the level pack, so teachers do not distribute learning results by accident.
- Data formats are versioned, validated and migrated on schema changes; migrations have automated tests.

## PD-005 – Step limits and end conditions

*Decided on 2026-11-25 during the consistency review; delegated to the coding agent and approved by the project owner. This also applies to PD-006 to PD-010.*

- The step limit is stored **per test world** as the required field `maxSteps` (1–100 000). This satisfies the wording "step limit per level" in PD-003 and `requirements.md`: the level editor suggests 500 for new test worlds and offers „Für alle Testwelten übernehmen“ (Apply to all test worlds). There is no separate level field.
- **One step = one executed transition**, regardless of how many actions it has (also with an empty action list). A transition into the stop state is also a step; its actions are executed.
- If the stop state is reached after step `n ≤ maxSteps`, the run ends with `haltedNormally`. If stop has not been reached after `maxSteps` steps, it ends with `stepLimitExceeded` **before** step `maxSteps + 1` is executed.
- A failed step does not increase the step counter; the diagnostic names the attempted step `n + 1`.
- Sandbox runs without a level use a default limit of 10 000 steps, adjustable from 1 to 100 000.
- `haltedNormally` must be listed explicitly in `successCriteria.all` of **every** test world (required by the schema); the level editor shows it as a criterion that cannot be removed. Further criteria are checked on the final world after a normal halt; their coordinates must lie inside the world.
- Every level has exactly one test world with `role: main`; it is always `required: true`. Test worlds are checked and shown in the order of `testCases`.

## PD-006 – Program validation and runnability

- Diagnostics are **errors** (block start and single step) or **warnings** (start allowed). The full catalog is in [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md). Graph and table show the same diagnostics on the same elements.
- Overlapping transitions are **only a validation error** (`OVERLAPPING_TRANSITIONS`); a program with an overlap cannot be started. `AMBIGUOUS_TRANSITION` remains only as a defensive runtime code of the engine API for unvalidated input and must not be reachable in the app (test).
- Missing transitions are allowed; uncovered sensor combinations appear as the warning `INCOMPLETE_COVERAGE`. If such a combination occurs at runtime, the run ends with `error` / `NO_MATCHING_TRANSITION`.
- Every transition names **each** selected sensor of its source state exactly once (`true`, `false` or `any`) and no other sensors.
- When a sensor is added to a state, all existing transitions of that state get `any` for it – the semantics stay unchanged. When a sensor is removed, its condition is dropped; overlaps that arise are shown as errors, not resolved automatically. Both can be undone.
- *Amended by PD-046:* in the panda's programs every case of a state has exactly one rule. Adding a sensor splits every rule into one rule per answer (same actions and next state); removing one merges the rules that then overlap (the earlier rule wins). Missing transitions and overlaps can only come from older files; their first edit fills open cases.
- The stop state has the **reserved ID `STOP`**, is not in `states[]`, has no outgoing transitions and is shown as „Stopp“ (Stop) via an i18n key. An automaton has at least one normal state; the start state is a normal state.
- Transitions have **no priority**. Their order in the file and the table is presentation only.
- If the program, the world or the flower bed is changed during a run, the debugger is **reset automatically**: the run is discarded, a short notice says why, and the next single step or test starts fresh with the current program. Test results become invalid (see `level-and-project-model.md` §3). *Amended on 2026-11-26 by the project owner (tester feedback #17, „Wenn der Automat geändert wird, sollte der Debugger automatisch zurückgesetzt werden“ – when the automaton changes, the debugger should reset itself); before, the run was paused and marked „stale“ and its history stayed viewable until reset. Implemented in ADR-103.*

## PD-007 – Size and import limits

The limits apply equally to the editor, import and the engine API; exceeding them produces the diagnostic `LIMIT_EXCEEDED` with the affected size.

| Size | Limit in v1 |
|---|---|
| World width and height | 3–20 cells (performance and graphics tests cover 20×20; larger worlds require a new PD) |
| Decoration elements per world | ≤ 400 |
| Normal states per automaton | 1–50 |
| Transitions per state | ≤ 32 |
| Actions per transition | 0–20, run as one step; a program level may allow fewer (`maxActionsPerRule`, PD-011) |
| State name | 1–40 characters; duplicate names are a warning |
| Test worlds per level | 1–10 (acceptor levels: none) |
| Example words per acceptor level | 1–63, each word 0–40 characters (PD-012); none in a distinguish level (PD-034) |
| Levels per pack | 1–100 |
| Hints per level | 0–10, each ≤ 500 characters |
| Level title / description | 1–80 / ≤ 2000 characters; tags ≤ 10 of ≤ 30 characters each |
| IDs (level, test world, state, transition, project, pack) | `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`; `STOP` is reserved as a state ID |
| `maxSteps` | 1–100 000 |
| Import file | ≤ 5 MiB (world, level, project, pack); ≤ 50 MiB (backup) |
| JSON nesting depth | ≤ 32 |
| Backup content | ≤ 1000 projects, ≤ 1000 custom levels, ≤ 10 000 progress entries |
| Undo history | 100 entries per open document |
| Debugger history | complete up to `maxSteps`, exactly backward to step 0 (ADR-028) |

The file size is checked **before** `JSON.parse`, depth and counts before any further processing.

## PD-008 – Built-in levels and learning path

*Implemented in ADR-035, ADR-054 and ADR-074.*

- v1 ships an ordered learning path of at least six levels. The shipped levels come from `src/content/levels/builtin-levels.json` (since M6.5: 32 levels in 7 chapters with optional puzzle branches, ADR-035; since 2026-11-26: 49 levels in 9 chapters; since the one-action chapter (PD-032): 53 levels in 10 chapters with three guide levels, PD-012, PD-013; since the first wave of further task types (PD-034): 63 levels in 10 chapters, 57 of them build levels; order and chapters in `src/content/learn-path.json`); build levels pass the real core engine with their reference automata from `fixtures/levels/seed-reference-automata.json`, every question of a predict level has a computed answer, and a distinguish level's stored answer is the computed one (CI test `tests/golden/reference-levels.test.ts`).
- Across the learning path, each proven by the reference automata:
  - at least **two** levels need a reference automaton with **≥ 2 normal states**,
  - each of the five actions and each of the six sensors occurs in at least one Mealy reference automaton; acceptor levels do not count for this, and neither do predict or distinguish levels (PD-034),
  - at least one reference run crosses a torus edge.
- All built-in levels are accessible immediately; the order is a recommendation, not an unlock.
- Built-in level IDs are descriptive slugs (`L01-…`); custom levels get `custom-<UUID v4>`. Whether a level is built in, and therefore read-only, follows only from its origin in the app bundle, **never** from a field in the file. An import with the ID of a built-in level is offered as a copy with a new ID.

## PD-009 – Getting started: the first-run tour

*Decided on 2026-11-25 (see PD-005); changed by the project owner on 2026-11-26. Implemented in ADR-059.*

- On first start, the app offers a short guided start that can be skipped at any time: (1) **direct control** – action buttons act one at a time on a practice copy of the world, without a program; (2) a first rule in the transition table; (3) run and single step. The tour can be restarted from „Hilfe“ (Help); "already seen" is stored locally.
- Since M6.5 (owner decision of 2026-11-26, ADR-035), the direct levels of chapter 1 (difficulty 0) take over step 1; the guided start with steps 2 and 3 runs in the first program level, and the sensor follows with „Neu in diesem Level“ (New in this level) in the first level with a sensor.
- **Since ADR-043** (owner feedback of 2026-11-26: "I don't think we need both"), the guided start is the help „Was muss ich jetzt tun?“ (What do I do now?, PD-013; today the „Hilfe“ button, PD-017). In the first program level it opens by itself and briefly explains how it works. There is no separate introduction card any more. The tour ends when the help is closed or the level is solved.
- The entry „Einführung starten“ (Start introduction) is now called **„Rundgang: So funktioniert die Hilfe“** (Tour: how the help works), so it cannot be confused with the introduction pages (PD-016).
- Direct control in the sandbox („Panda direkt steuern“): see PD-020.
- Hints revealed one by one, not graded; no points, stars, timing or leaderboards: see PD-021.

*Split out on 2026-11-26: direct control → PD-020; hints and no rewards → PD-021.*  
*Merged in on 2026-11-26 from PD-018: the new name of the tour.*

## PD-010 – Accessibility and platform targets

- **Target: WCAG 2.2 level AA** for all workflows. The graph editor may require pointer input for fine manipulation, because the transition table offers the same functions fully by keyboard and screen reader. The world view gets a text alternative (object list with coordinates and panda status).
- Minimum size of touch targets: 44 × 44 CSS pixels. `prefers-reduced-motion` is respected and can also be switched in the settings.
- Automated checks with axe-core in Playwright for every main view: no violations of level `serious` or `critical`. In addition, a documented manual check (keyboard only; NVDA or comparable in the browser; TalkBack smoke test in the emulator).
- **Browsers:** the current and previous major version of Chrome, Edge, Firefox and Safari (macOS/iPadOS) at release time; Playwright projects Chromium, Firefox and WebKit.
- **Android:** `minSdk` follows the requirement of the chosen Capacitor version and is not lowered. Emulator tests at least on the newest stable API level and, if available as a system image, on `minSdk`; one phone profile (≈ 360 × 800 dp) and one tablet profile (≈ 800 × 1280 dp).
- **E2E viewports:** 360 × 800 (phone), 768 × 1024 (tablet portrait), 1024 × 768 (tablet landscape), 1440 × 900 (desktop).

## PD-011 – Action sequences in a rule; one action per rule as a level rule

*Decided on 2026-11-26 by the project owner: "Wir lassen doch mehrere Aktionen pro Regel zu (wie in Kara). Allerdings sollte es vor den DEA's ein paar Aufgaben geben, bei denen das nicht mehr erlaubt ist." (We do allow several actions per rule after all, as in Kara. But before the DFAs there should be a few tasks where this is no longer allowed.) Implemented in ADR-091. This replaces the earlier rule of the same day "at most one action per rule" (ADR-037).*

- A transition holds a **sequence of 0–20 actions**. They run in order and atomically as **one** step (PD-005, ADR-007): if one fails, the whole transition is discarded.
- A program level may allow fewer actions per rule with the optional field `maxActionsPerRule` (usually 1). More actions are then the validation error `MULTIPLE_ACTIONS`; the program does not start in that level. The editor offers „In Einzelschritte aufteilen“ (Split into single steps): helper states without sensors, can be undone. There is no silent restructuring on import.
- Sandbox, custom levels without the field and all other built-in levels allow sequences.
- Purpose: learners first write compact programs; before the acceptors they see that automata with one action per transition are as powerful as automata with action sequences (PD-032).

## PD-012 – Acceptors, words and languages

*Decided on 2026-11-26 by the project owner (concept `docs/concepts/acceptors-and-languages.md` with the owner's additions: "That all looks good. Please implement it accordingly."); implemented in ADR-040, ADR-083 and ADR-073.*

- Besides the Mealy automaton there is the **acceptor** (DFA, `kind: "acceptor"`). It reads a **word** in a generated **bed** (a row with an end-of-word cell and a rock) and says **yes** or **no** at the end. It is a restricted automaton of the same engine: each state reads exactly the sensor „Blüte?“ (Blossom?), each rule has exactly the action `move`, `STOP` is not allowed.
- An acceptor level (`mode: "acceptor"`) describes a **language** by up to 63 **example words** with the expected verdict; it has no test worlds. Success = every word judged correctly. "All example words judged correctly" does not prove the language.
- **Limits:** words up to 40 characters (beds are generated and not bound to the world size 20), up to 63 example words per level.
- **Format:** the fields are added **optionally in schema version 1**. Deviating from the concept's recommendation (schema version 2), the precedent of ADR-035 applies: version 1.0 is not yet released; there is only the local release candidate. Existing files and hashes stay valid unchanged.
- NFAs, regular expressions, minimization and pushdown automata remain excluded (concept §6). *Amended by PD-079 (2026-12-06): NFAs and ε-NFAs for acceptors come in path 3; regular expressions, minimization and pushdown automata stay excluded.* *Amended by PD-081 (2026-12-06): regular expressions come as „Muster“ (patterns) for acceptors in path 4; minimization and pushdown automata stay excluded.*

*Split out on 2026-11-26: the four help stages → PD-022; blossom kinds and the sensor „Blüte?“ → PD-023.*

- *Amended by PD-076 (2026-12-06):* how the rules are written is a view the learner chooses; what an incomplete acceptor means is the level rule „Mit Falle“ / „Ohne Falle“.

## PD-013 – Step-by-step guides

*Decided on 2026-11-26 by the project owner ("The first tasks with states are still hard for children … step-by-step guide … After that a similar task to solve on your own. A button ‚Was muss ich jetzt tun?‘ …"); implemented in ADR-041.*

- Three **guide levels** lead click by click through a program: two states in a row, a sensor with a loop, a change of state. Each is directly followed by a similar task to solve alone.
- A step names the action in words and marks the control with a frame. The marker shows the **text of the step** at the element, not just „Hier!“ (Here!) – in the demo, the guide and the level help alike. A step counts as done as soon as the program (or the run) shows it. The guide grades nothing and does not affect `completed` (PD-021).
- **Testing and debugging** (ADR-043, feedback of 2026-11-26; now ADR-041): during the test step the guide follows the run: watch, „Fortsetzen“ (Resume), after a failure „… debuggen“ (Debug …) and „Einzelschritt“ (Single step), finally „Alle Gärten testen“ (Test all gardens).

- *Amended by PD-035:* the guide of a guide level is optional; it can be hidden and shown again in the level, and the level can be started with it hidden.
- *Amended by PD-060 (2026-11-28):* a running guide is a slim bar; the step stands in the bubble at the control.

*Merged in on 2026-11-26 from PD-016: the step text at the marked element.*  
*Merged out on 2026-11-26: the button „Was muss ich jetzt tun?“ in the first program levels → PD-017. Split out: „Level neu beginnen“ (Restart level) → PD-024.*

## PD-014 – Local profiles

*Decided on 2026-11-26 by the project owner ("I would like to be able to reset the learning path. Several profiles should be storable on the same PC."); implemented in ADR-042.*

- **Profiles:** up to 20 profiles can be created on one device. Each profile has its own learning progress, its own programs and projects, its own levels, its own versions and its own learning settings („Einführung gesehen“ (Introduction seen), „Mehr Hilfe anzeigen“ (Show more help)). „Bewegung reduzieren“ (Reduce motion) applies to the whole device.
- Profiles are **not accounts**: no password, no roles, no synchronization. Anyone at the device can open any profile; the settings say so. This does not change the non-goal "no multi-user account".
- The first profile („Mein Profil“, My profile) contains the existing data and can be renamed but not deleted. Other profiles can be deleted, except the active one; the app asks first.
- A backup always saves, and an import always fills, the **active** profile.

*Split out on 2026-11-26: resetting the learning path → PD-025.*

## PD-015 – Sensors and actions step by step

*Decided on 2026-11-26 by the project owner (notes from a test with a child: sensors, help, next level, demo, text in the table, adding states, touch; later: "What is not there yet does not confuse."); implemented in ADR-045.*

- **Sensors step by step:** the first program levels offer no sensor. Each sensor appears from the level of the learning path that introduces it under „Neu in diesem Level“ (New in this level). Custom levels and the sandbox offer all sensors.
- **Actions step by step:** like the sensors, the actions are added one by one. In the first mission there are only „Vorwärts“ (Forward) and „Blüte aufheben“ (Pick up blossom).

*Merged in on 2026-11-26 from PD-019: actions step by step.*  
*Split out on 2026-11-26 from the test notes: size of the help button and little text in the table → PD-017; completion dialog → PD-026; demo → PD-027; touch → PD-028. „Zustand hinzufügen“ (Add state) below the states and „+ Neuer Zustand“ (+ New state) in the target selection are UI details, now in [`ui-and-interactions.md`](ui-and-interactions.md).*

## PD-016 – Introduction pages before new features

*Decided on 2026-11-26 by the project owner ("This is a learning program, not a game; a bit of theory does not hurt."); implemented in ADR-046.*

- **Own page:** new terms and new controls are introduced before the puzzle on a page of their own with its own layout, not in the puzzle itself. On the first visit to a new level it appears first; afterwards it can be reached from the task.
- **Controls too:** controls are introduced as well, for example renaming states and the graph view.
- **Trying out:** examples on the page can be tried out and do not change the learner's own program.
- **The demo stays:** the demo (PD-027) remains available in addition.
- **Three ways in:** the introduction ends with three ways: demo, step by step with the guide, try it right away – as far as the level has a guide. It adds the note that the help is available in the level at any time. Text without value for learners, such as „Danach kommt das Level …“ (Next comes the level …), is dropped.
- *Amended by PD-035:* trying it right away is offered in every introduction, also before guide levels; demo and guide are marked as optional.

*Merged in on 2026-11-26 from PD-017: the three ways out of the introduction and the removal of useless text.*  
*Merged out on 2026-11-26: the step text at the marked element → PD-013.*

## PD-017 – One help in the level

*Decided on 2026-11-26 by the project owner (two hint systems could not be told apart by learners); implemented in ADR-047.*

- **One button „Hilfe“ (Help)** replaces „Tipp anzeigen“ (Show hint) and „Was muss ich jetzt tun?“ (What do I do now?). It asks what you need help with:
  - „Was muss ich nochmal tun?“ (What do I have to do again?): the task in other words, a separate text per level
  - „Gib mir einen Tipp“ (Give me a hint): the graded hints
  - „Ich komme gar nicht weiter“ (I'm completely stuck): the next step of the guide; without a guide, the most concrete hint
  - after a failed test, „Warum klappt es nicht?“ (Why doesn't it work?)
  - with an error, „Erkläre den Fehler“ (Explain the error)
  - „Wie baue ich ein Programm?“ (How do I build a program?): the help on building a program is a question in „Hilfe“ in levels.
- **Prominent only at the start:** the help is large and explained only in the first two program levels (ADR-047 also includes the first two levels of the path); after that it is a small button.
- **Little text in the table:** the table shows little explanatory text; explanations live in the help.

*Merged in on 2026-11-26: the button „Was muss ich jetzt tun?“ from PD-013; the size rule and the table-text rule from PD-015; the question „Wie baue ich ein Programm?“ from PD-018.*  
*Merged out on 2026-11-26: the three ways out of the introduction → PD-016.*

## PD-018 – Introductions as book stations on the path map

*Decided on 2026-11-26 by the project owner; implemented in ADR-048.*

- **Path map:** introductions are stations of their own with a book symbol, placed before their level. You can jump to them directly or skip them via the level station.

*Split out on 2026-11-26: trying again alone → PD-029; the question „Wie baue ich ein Programm?“ → PD-017; the name of the tour → PD-009; the learning book → PD-030; golden introductions → PD-031.*

## PD-019 – Rich introductions

*Decided on 2026-11-26 by the project owner; implemented in ADR-049 and ADR-090.*

- **Don't assume too much:** the first introduction explains the panda, the garden and its things, and the buttons you need at the start. Every further action is explained when it is added.
- **Motivate:** every introduction has a motivating opening and explains more than terms.
- **Examples from the start:** even the first introductions have small examples. In mini-worlds you control the panda yourself.

*Merged out on 2026-11-26: actions step by step ("only what is already there") → PD-015.*

## PD-020 – Direct control

*Decided on 2026-11-25 (see PD-005) as part of PD-009; split from PD-009 on 2026-11-26; implemented in ADR-058 and ADR-072.*

- Direct control remains available in the sandbox as „Panda direkt steuern“ (Control the panda directly). It uses the same core function as transitions, works on the simulation snapshot and never changes the edited world; reset restores the initial state.

## PD-021 – No scoring or rewards

*Decided on 2026-11-25 (see PD-005) as part of PD-009; split from PD-009 on 2026-11-26; implemented in ADR-077.*

- Level hints are revealed one by one. Revealing them is not graded and does not affect `completed`.
- No points, stars, timing or leaderboards.

## PD-022 – Four help stages for acceptors

*Decided on 2026-11-26 by the project owner as part of PD-012; split from PD-012 on 2026-11-26; implemented in ADR-081.*

*Superseded by PD-076 (2026-12-06): three views chosen in the level and the level rule „Mit Falle“ / „Ohne Falle“ replace the four help stages and „Mehr Hilfe anzeigen“.*

- **Four help stages** remove the scaffolding step by step (`acceptor.stage`): 1 everything visible (forward on every edge, an end-of-word rule per state), 2 reading means forward, 3 yes states (without a mark, no applies), 4 classic DFA (silent no on a missing rule).
- In stages 1–3 a level is only completed without an open case.
- Learners can switch on more help („Mehr Hilfe anzeigen“, Show more help), never below the stage of the level.

## PD-023 – Blossom kinds and the sensor „Blüte?“

*Decided on 2026-11-26 by the project owner as part of PD-012; split from PD-012 on 2026-11-26; implemented in ADR-082.*

- The cherry blossom is the default kind "pink"; the new kind is the "white" blossom.
- The sensor „Blüte?“ (Blossom?, `blossomKind`) answers „keine“ (none), „rosa“ (pink) or „weiß“ (white); `placeBlossom` plants pink.
- It appears in the sensor selection only where white blossoms are in play.

## PD-024 – Restart a level

*Wish of the project owner of 2026-11-26 as part of PD-013; split from PD-013 on 2026-11-26; implemented in ADR-043.*

- Each level can be reset after confirmation with „Level neu beginnen“ (Restart level): program, results, revealed hints, help and progress of this level. Everything else stays.

## PD-025 – Reset the learning path

*Decided on 2026-11-26 by the project owner as part of PD-014; split from PD-014 on 2026-11-26; implemented in ADR-084.*

- **Reset the learning path** (in the active profile, after confirmation): the progress of all levels and the programs in the levels are deleted; the introduction appears again. Sandbox projects, custom levels, reference solutions and other profiles stay.
- *Amended by PD-065 (2026-11-29):* everything the learning path shows only once appears again, including the explanation of the slim guide bar; the profile's settings stay.

## PD-026 – Completion dialog

*Decided on 2026-11-26 by the project owner (the tester overlooked the button to the next level); split from PD-015 on 2026-11-26; implemented in ADR-085.*

- When a level of the learning path is solved, the dialog „Super, geschafft!“ (Great, done!) appears with „Weiter mit ‹nächstes Level›“ (Continue with ‹next level›).
- *Amended by PD-035:* the way on along the main path is the primary choice; a bonus level that branches off is suggested in the dialog as optional and harder.
- *Amended by PD-063 (2026-11-28):* it appears after the panda has arrived, beside the garden instead of over a dimmed page, with the happy panda and the progress on the path.

## PD-027 – Demo

*Decided on 2026-11-26 by the project owner (introduce new concepts with something to watch first, then practice); split from PD-015 on 2026-11-26; implemented in ADR-086.*

- Where a level introduces new terms with a guide, you can first watch how the program is built and tested step by step, and practice yourself afterwards.
- The demo changes neither the learner's own program nor the progress.
- *Amended by PD-035:* the demo is optional and says before and at its end that the learner then builds the same program alone; its end appears where the learner watched it.
- *Amended by PD-045:* the demo is turned off; it stays built and can be turned on again.

## PD-028 – One finger scrolls the page on touch devices

*Decided on 2026-11-26 by the project owner (on touch devices one often moved the world or the diagram instead of scrolling the page); split from PD-015 on 2026-11-26; implemented in ADR-038.*

- One finger on the world or the diagram scrolls the page; two fingers pan and zoom.

## PD-029 – Try again alone

*Decided on 2026-11-26 by the project owner as part of PD-018; split from PD-018 on 2026-11-26; implemented in ADR-087.*

- Whoever solved a level with a lot of help is encouraged to try it again alone. A lot of help means: the demo, „Schritt für Schritt“ (Step by step) or „Ich komme gar nicht weiter“ (I'm completely stuck) more than once; all hints count as once.
- The level stays solved.
- *Amended by PD-035:* trying again alone is an optional offer, shown below the way to the next level.

## PD-030 – Learning book

*Decided on 2026-11-26 by the project owner as part of PD-018; split from PD-018 on 2026-11-26; implemented in ADR-088.*

- A separate menu entry shows all introductions like a book.
- Each introduction shows its tasks with their status at the bottom.

## PD-031 – Golden introductions

*Decided on 2026-11-26 by the project owner as part of PD-018; split from PD-018 on 2026-11-26; implemented in ADR-089.*

- When all required tasks of an introduction are solved, it turns golden. Optional puzzle tasks appear but do not count.

## PD-032 – One-action chapter before the acceptors

*Decided on 2026-11-26 by the project owner (see PD-011); implemented in ADR-091.*

- Chapter 8 „Eine Aktion pro Regel“ (One action per rule) comes directly before „Wörter und Sprachen“ (Words and languages). Its levels repeat known tasks („Kehrtwende“, „Blütenreihe“, „Hin und her“, optionally „Um den Felsen herum“) with `maxActionsPerRule: 1`.
- Its introduction shows „In Einzelschritte aufteilen“ on an example and names the result: automata with action sequences and automata with one action per rule are **equally powerful** (glossary „Gleich mächtig“); the chains only need more steps and states.
- The rest of the learning path teaches action sequences in one rule (tutorial L47); states are introduced where a task needs memory (L49).
- Difficulty follows the scale of ADR-074 for the solutions with action sequences; guided levels count one level lower.

## PD-033 – „Auf Blüte“ and „Blüte?“ never in the same state

*Decided on 2026-11-26 by the project owner ("Wir brauchen nie „Blüte?“ und „Auf Blüte“ gleichzeitig." – We never need both at once); implemented in ADR-092.*

- A state selects at most one of the sensors „Auf Blüte“ (`onBlossom`) and „Blüte?“ (`blossomKind`); both ask for the blossom under the panda. A state therefore selects at most five of the six sensors (PD-007, schema).
- Both together are the structure error `EXCLUSIVE_SENSORS`; a sensor selected twice is `DUPLICATE_SENSOR`. The editor locks the other sensor and says why.

## PD-034 – Further task types

*Decided on 2026-11-26 by the project owner ("Das Konzept mit den Empfehlungen sieht gut aus, setze das so um." – The concept with its recommendations looks good, implement it like that), based on [`../concepts/task-types.md`](../concepts/task-types.md) with every recommendation of its section 7.3 accepted; implemented in ADR-096 to ADR-101.*

- Besides building a program from an empty table, levels may ask for five further activities:
  - **„Was passiert?“** (What happens?, predict): the learner reads a given program and predicts end cell, facing, outcome („hält an“ – halts, „Fehler“ – error, „hört nie auf“ – never stops), state, state after step *k*, step count, blossoms left, the failing test world, or an acceptor's verdict; or says by hand whether a word belongs to a language.
  - **„Finde den Fehler“** (Find the bug, fix): a given program fails at least one test world; the learner repairs it.
  - **„Ergänze das Programm“** (Complete the program, complete): part of a program is given and locked; the learner fills the open part.
  - **„Baue weiter“** (Build on it, continue): the learner's own program of a previous level is taken over, and only some kinds of change are allowed (mirror, extend, complement, split into single steps).
  - **„Gleich oder verschieden?“** (Same or different?, distinguish): two visible acceptors; the learner finds a word on which they answer differently, or says „Sie sagen immer dasselbe“ (they always agree).
- Ground rules: every check is deterministic and uses only visible data; no scores, stars, timers or attempt counters (PD-021); a wrong answer gives feedback and another try; the same engine computes every answer; table and keyboard first.
- Predict levels run the given program only after an answer is entered, or with „Ich weiß es nicht – zeig es mir“ (I don't know – show me), which counts as strong help (ADR-048). „Hört nie auf“ is only correct when the run provably repeats a configuration.
  - *Amended by PD-036:* all questions of a predict level stand on one card; the run is shown only after one „Prüfen“ (check) of all answers, or after „Ich weiß es nicht – zeig es mir“.
- Locks and the state limit are requirements: they block completion, never a run. A state limit is never an optional bonus goal (PD-021).
- „Baue weiter“ without a passing program of the previous level starts with the level's example program and says so; „Mit dem Beispielprogramm neu beginnen“ (restart with the example program) is always offered.
- In the first level that splits action sequences by hand, „In Einzelschritte aufteilen“ is not offered (`offerSplit: false`); later levels offer it.
- The app may check internally whether two acceptors are equivalent; the method is never shown to learners. A hidden judge automaton is not used.
- Lesson sections „Denk nach“ (think about it) with „Antwort zeigen“ (show answer) are allowed sparingly; they are not checked, stored or counted.
- Format: optional fields in schema version 1 (before 1.0.0 is published).
- The first wave adds one main level per type and chapter and converts L09 „Spiegelbild“ and L50 „Kehrtwende – einzeln“ into „Baue weiter“ levels; whether some existing puzzle levels are replaced is decided after a test with children. Matching programs, counterexample worlds and a judge oracle come later, each with its own decision.
- *Amended by PD-079 (2026-12-06):* a further task type „Lauf finden“ (find a run: choose a run to Ja for each word), the predict questions „In welchen Zuständen sind die Läufe …?“ and „Wie viele Läufe gibt es …?“ for nondeterministic levels, and an automaton shown read-only beside a build task (chapters 3 and 5 of path 3).
- *Amended by PD-081 (2026-12-06):* a further task type „Muster schreiben“ (write a pattern), checked on the whole language with the shortest differing word shown; „Passt das Wort?“ and „Gleich oder verschieden?“ also for patterns, and a pattern shown read-only beside a build task (path 4).

## PD-035 – A clear learn flow: page kinds, optional help, task on top

*Decided on 2026-11-26: feedback of a tester relayed by the project owner ("make sensible decisions yourself"); the owner clarified item #15 (both trying again alone and building the level oneself after the demo). Implemented in ADR-102.*

- **Page kinds are named:** an introduction and a level (task) look different and say what they are – an introduction is read and tried, nothing is checked; a level is a task that is checked. The path map explains its three kinds of station (introduction, level, bonus level).
- **Pictures are not buttons:** pictures of controls in an introduction never look pressable.
- **A new page starts at the top**, for example when opening a level, an introduction or the map. Switching between views of the same page does not count as a new page.
- **The task always stands above the world**, on every screen and in every level.
- **Guide and demo are optional:** every introduction offers trying it right away; the guide of a guide level can be hidden and shown again in the level. The demo says before and at its end that the learner then builds the same program alone. Its end and the way on appear below the world, where the learner watched it.
- **Main path first:** after a level, the way on along the main path is the primary choice. A bonus level that branches off is suggested as optional and harder; trying again alone after much help (PD-029) is shown as optional, below the way on.
- New UI texts in this change say „Garten“ (garden) instead of „Welt“ (world); the global rename follows separately (owner decision, 2026-11-26). *Done by PD-038.*

## PD-036 – Predictions without coordinates, all answers before the run, screen directions

*Decided on 2026-11-26 by the project owner after tester feedback #9–#12 („Erst alle, dann Lauf“ – first all, then the run; screen directions instead of compass points; the details left to the coding agent); amends PD-034; implemented in ADR-104.*

- **One card, „Erst alle, dann Lauf“:** a „Was passiert?“ level shows all questions on one card. The learner answers every question, one „Prüfen“ checks them all together, and only then does the run play. Before that, no run and no debugger are shown. There is no „Nächste Frage“ (next question) any more (#10, #11).
- „Prüfen“ is enabled only when every question has an answer. Each question then says right or not yet right; the card does not reveal the right answer, the run does. Wrong answers can be changed and checked again. The help still names the right answer on request.
- „Ich weiß es nicht – zeig es mir“ is one button for the whole card: it plays the run before any answer and counts once as strong help. Answers given afterwards still count.
- **Cells without coordinates (#9):** an end cell is answered by tapping or clicking the cell in the world; the chosen cell is marked. The world shows the world of the question being worked on, and a tap there answers that world's cell question. There are no „Spalte“/„Zeile“ selects and no numbers on screen. Keyboard and screen readers use the focusable world (arrow keys, Enter); its description counts cells from 1 and names the edges („Feld 3 von links in Reihe 2 von oben“).
- **Screen directions (#12):** the panda's facing is named as on the screen – „nach oben“, „nach rechts“, „nach unten“, „nach links“ – everywhere in the app and the content, never „Norden/Osten/Süden/Westen“. Where a facing is chosen, an arrow stands beside it. Turns („Links drehen“, „Rechts drehen“) and the sensors „Felsen links/rechts“ stay relative to the panda, and lessons and glossary say so („zu seiner linken Seite“). Internal ids (`north` …) and the file format are unchanged.
- New UI texts say „Garten“ (garden) instead of „Welt“ (world), ahead of the planned global rename. *Done by PD-038.*

## PD-037 – A level may withhold sensors

*Decided on 2026-11-26 by the coding agent, delegated by the project owner ("make sensible decisions yourself"), after tester feedback #20: „In „Die versteckte Blüte“ sollte der Sensor „Auf Blüte“ gesperrt sein, sonst kann man einfach die Lösung von vorher kopieren.“ (In „Die versteckte Blüte“ the sensor „Auf Blüte“ should be locked, otherwise you can just copy the previous solution.) Implemented in ADR-105.*

- A program level can name the sensors it offers (`allowedSensors`). Missing means every sensor; on the learning path, sensors still appear one after the other (PD-015), and a level only takes some of them away.
- In such a level the panda has no other sensor: the editor does not offer it, and a program that selects one does not start (`SENSOR_NOT_AVAILABLE`, naming the sensor). A sensor a state already selects stays visible, so it can be switched off.
- The task text says which sensor is missing. The level editor offers „Sensoren in diesem Level“ (sensors in this level) for own levels.
- Purpose: a task that introduces a sensor really needs it; a copied solution of an earlier level does not solve it.
- L20 „Die versteckte Blüte“ is the first built-in level that withholds a sensor („Auf Blüte“).

## PD-038 – „Garten“ instead of „Welt“

*Decided on 2026-11-26 by the project owner after tester feedback #1 („Willkommen im Garten“: the term „Welt“ (world) was unclear, „Unter der Welt“ (below the world) misleading; the tester would have preferred „Garten“, „Spielfeld“ or „Schachbrett“). Wording details delegated to the coding agent ("make sensible decisions yourself"); the revision rule is ADR-106.*

- The app says **„Garten“ (garden)** wherever it said „Welt“: UI texts, diagnostics, learning content, glossary and the names of test worlds. Compounds follow: „Testgarten“/„Testgärten“, „Hauptgarten“, „Pflichtgarten“, „Zusatzgarten“, „Gartengröße“, „Alle Gärten testen“, „‹Name› testen“ with the garden's name.
- Sentences are rewritten for the masculine noun (der/den/dem/des Gartens, plural die Gärten), not replaced word by word. Where „auf der Welt“ named a place on the playing field, the text says „im Garten“ or „auf die Felder im Garten“. „Unter der Welt“ becomes „Unter dem Garten“, short and the same everywhere.
- „Spielfeld“ and „Schachbrett“ are not used: the app and its story already speak of the garden, and new texts since PD-035 say „Garten“.
- Identifiers do not change: the file type `.pmworld.json`, code names (`world`, `testCase`), i18n keys, routes and level ids stay, so saved projects, levels and progress stay valid. The glossary entry id becomes `testgarten`; glossary ids are content, not stored data.
- Renaming the test worlds of the built-in levels („Hauptwelt“ → „Hauptgarten“, „Testwelt N“ → „Testgarten N“) keeps every level revision: a test world's name is display text and not part of the success rules (ADR-106). Learners see no „Neue Version verfügbar“.
- Own levels created before this change keep the names they were given; new ones start with „Hauptgarten“ and „Testgarten N“.
- Leftovers of PD-035/PD-036 fixed in the same pass: the introduction before L47 no longer promises that the guide shows every click without saying that it can be hidden („Anleitung ausblenden“ / „Anleitung zeigen“).

## PD-039 – Project license: MIT for code, CC BY 4.0 for content, name and icon reserved

*Decided on 2026-11-27 by the project owner in an interview about what others may do with the project; the license names and the file assignment were proposed by the coding agent and accepted. Details and rationale: [`../legal/project-license.md`](../legal/project-license.md). Fulfills ADR-014.*

- **Code** (source, tests, tools, configuration) is licensed under **MIT**. Closed and commercial reuse is allowed; the copyright notice and license text stay in every copy.
- **Learning content, documentation and game graphics** are licensed under **CC BY 4.0**: teachers may reuse and change levels, texts and graphics outside the app, also commercially, with attribution.
- **The project name and the app icon are reserved.** Unmodified copies and builds may be redistributed and hosted under the original name and icon; a modified version needs its own name and icon.
- The copyright notices (`LICENSE`, `LICENSES/`, `REUSE.toml`) name **„The Pandomat contributors“**; each contributor keeps the copyright in their own contributions, and the attribution CC BY 4.0 asks for is „The Pandomat contributors“. *Amended on 2026-12-02 by the project owner before the repository went public: no personal name in the notices.* The name was first a **working title**; renaming changes only the reservation, not the licenses. *Amended by PD-043: the name is „Pandomat“.*
- Contributions are accepted under the same licenses with a Developer Certificate of Origin sign-off; there is no contributor license agreement.
- The assignment per file is machine-readable in `REUSE.toml`; `tools/validate_bundle.py` checks that every license it names has its text in `LICENSES/`.

## PD-040 – Any static web server; schools host it themselves; embedding allowed

*Decided on 2026-11-27 by the project owner: the source is to be shared publicly, the owner hosts a demo, and schools that want to can host a copy themselves; embedding in other pages is „unproblematisch“ (unproblematic). The question was whether the binding header rules of ADR-078 are really needed. Amends ADR-078 and ADR-033; the guide is [`../development/deployment.md`](../development/deployment.md).*

- The web version must run on **any static web server with HTTPS** (or on `localhost`), also on one that does not let the operator set HTTP headers, such as GitHub Pages. No provider is chosen; where the demo runs is still open. *Amended by ADR-110: the owner first runs a closed test on Cloudflare Pages behind Cloudflare Access; a public demo is still open.*
- **Required** are only HTTPS, correct MIME types and the unchanged files of `dist/`. The app sends no data to a server, and the CSP already applies as a `<meta>` tag, so the security headers and cache rules are **recommended**, not required.
- **Embedding is allowed:** other pages, for example a school's learning platform, may show the app in an `<iframe>`. Neither the build nor the recommended header sets `frame-ancestors`. Browsers then keep the app's storage separately per embedding site; the guide says so.
- Schools and teachers may host an **unmodified** copy themselves under the original name (PD-039). The guide explains how, including a single computer via `localhost`; opening `index.html` as a file does not work.

## PD-041 – „Bambus“ instead of blossoms

*Decided on 2026-11-27 by the project owner after feedback that boys aged 10 to 12 do not want to collect blossoms. Of the two options in [`../concepts/theme-options.md`](../concepts/theme-options.md) the owner chose to stay in the garden („Bambus klingt gut“) and preferred „Pflanze den Bambus“ over „Pflanze die Bambussprosse“, accepting the grammar work; the plural „Bambusse“ and the new revisions were proposed by the coding agent and accepted („alles gut so“).*

- The collectible is **bamboo**: „der Bambus“, masculine. Labels: „Bambus ernten“ (pick up), „Bambus pflanzen“ (put down), sensors „Auf Bambus“ and „Bambus?“ with the answers „keiner“, „grün“ and „golden“. The kinds `pink` and `white` are shown as **green** and **golden** bamboo; acceptor words read „leer“, „Bambus“ or „leer“, „grün“, „golden“. *(Since PD-070 the symbol `none` reads „Lücke“.)*
- Picking up is „ernten“ (harvest), putting down is „pflanzen“ (plant); bamboo „wächst“ on a cell. Placing still uses nothing up (no inventory).
- Counted bamboo is „Bambusse“ (Duden plural); where nothing is counted the texts use the mass noun („den ganzen Bambus ernten“). Every text was rewritten sentence by sentence, as for PD-038.
- The bamboo is drawn larger and bolder than the blossom was: 0.48 of a cell instead of 0.38 (the owner after the first version: „Der Bambus dürfte ruhig etwas größer und auffälliger sein“), still clearly smaller than the panda and the same size in every context.
- The panda, the garden, bonsais, rocks and beds stay. The panda may sound a little less sweet (it is hungry, it likes bamboo); no points or rewards (requirements).
- Identifiers do not change: `blossom`, `pickBlossom`, `onBlossom`, `blossomKind`, `pink`/`white`, file and sprite names, level ids and glossary ids. Saved programs, projects and files stay valid.
- Level texts are display text and keep every revision (ADR-055). **Four levels get a new revision**, because state names of their given programs still had blossom grammar: L57 „Ergänze: Zurück zum Bambus“ (3), L58 „Der verflixte dritte Bambus“ („Noch keinen“, „Einen gesehen“; 2), L60 „Wie viele Schritte?“ („Ernten“; 2) and L63 „Gleich oder verschieden?“ („keiner“, „einer“; 2). Learners who solved them see „Neue Version verfügbar – erneut lösen“.
- Own levels and projects keep the texts their authors wrote.

## PD-042 – „Dein Panda“: outfits for the panda

*Decided on 2026-11-27 by the project owner („Vielleicht könnten wir zusätzlich einen oder zwei andere Panda-Sprites einbauen? Einen Ninja und einen Karate-Panda“, later „Und wie wäre ein zusätzliches Panda-Mädchen mit Blüte im Haar?“ and „Ausserdem sollte man den Panda einfacher wechseln können. Vielleicht direkt auf der Startseite?“); the drafts, the choice per profile and the limits were proposed by the coding agent and accepted („alles gut so“). Implemented in ADR-109.*

- Under „Dein Panda“ (Your panda) **on the start page** and in „Einstellungen und Hilfe“ (settings and help) every learner chooses how the panda looks: „Klassisch“ (classic), „Ninja“, „Karate“ or „Panda-Mädchen“ (panda girl). The choice belongs to the profile (PD-014) and is shown in the garden, on the path map, on the task card and in the introductions.
- **Ninja:** dark suit, hood and mask that leave the eyes free, red sash. **Karate:** white suit, black belt, red headband. **Panda-Mädchen:** a pink cherry blossom at the ear and eyelashes – the blossom of the old garden lives on as hair decoration.
- Outfits are pictures only: the same size, poses and animations as the classic panda; programs, levels, progress and files do not change, and the south view keeps both eyes.
- Every outfit is available from the start. Nothing is unlocked by progress (requirements: no artificial rewards).
- No weapons. No outfit copies a figure of a film or a game; the karate panda wears a karate suit and is not called „Kung-Fu-Panda“.
- *Amended by PD-077 (2026-12-06):* the outfits are shown as pictures without names; each picture has a description („Panda mit Strohhut“) for screen readers and as a tooltip.
- Further outfits are welcome; each one is content (sprites and a name), not a new decision. Added on 2026-11-27 on the owner's request („Eine Ballarina (mit Tütü), einen Reisbauern (mit Hut, siehe Bild), einen Ritter, einen Fußballspieler und ein Mädchen mit einer langen Haaren“): **Ballerina** (pink leotard, tutu, tiara), **Reisbauer** (rice farmer: wide conical straw hat, blue shirt), **Ritter** (knight: armour with a shield emblem, helmet with nose guard and plume, no weapon), **Fußball** (football: red shirt with the number 7, green shorts and dark gelled hair with a quiff; on 2026-11-28 the owner asked „Kann der Fussballer ein bisschen mehr aussehen wie Cristiano Ronaldo?“ (can the footballer look a bit more like Cristiano Ronaldo?) – he gets that star's trademarks, but no portrait, name or club or national badge) and **Lange Haare** (long hair: brown hair down to the body, with a fringe).

## PD-043 – The app is called „Pandomat“

*Decided on 2026-11-27 by the project owner after a name brainstorm with the coding agent and a test page that showed „Pandomat“ and „Pandomatik“ side by side, each with the slogan „Wenn … dann … Panda!“ (If … then … panda!) and the subtitle „Programmieren mit Automaten“: „Beide Namen sind eng beieinander. Pandomat spricht sich besser aus, ist einfacher zu merken und kürzer.“ Replaces the working title „Panda Garden“ (PD-039). The same day the owner asked to remove every trace of the old name, also from identifiers: „Noch ist nichts veröffentlicht und es gibt nur einzelne Tester. Abwärtskompatibilität ist aktuell noch kein Problem.“ The subtitle in the header and the new file extensions were proposed by the coding agent.*

- The app is called **„Pandomat“**: panda + „Automat“ (automaton, also a vending machine). The texts use it like a product name, without an article: „Pandomat funktioniert …“.
- Why: shorter, easier to say and to remember, and it names what the children do – program a machine. It does not name the garden or what the panda collects, so it fits every outfit (PD-042) and a later theme ([`../concepts/theme-options.md`](../concepts/theme-options.md)). The old working title collided with several existing apps and games.
- The subtitle under the name in the header is **„Programmieren mit Automaten“** (programming with automata) instead of „Lernumgebung für deterministische Mealy-Automaten“. „Mealy“ stays in the texts for teachers (README, page description, documentation), not in the header children see.
- The slogan „Wenn … dann … Panda!“ is **not** used in the app yet; where it could go is open. *Amended by PD-044: the slogan stands on the start page under the name.*
- PD-039 applies unchanged: the reservation of name and icon covers „Pandomat“. The name is not a registered trademark. The trademark search on 2026-11-27 found no mark for Germany or the EU that conflicts with learning software ([`../legal/project-license.md`](../legal/project-license.md#points-to-know)).
- **Identifiers carry the new name too:** IndexedDB `pandomat` and `pandomat-profile-<id>`, localStorage keys `pandomat:…`, `format` values `pandomat-world`/`-level`/`-project`/`-pack`/`-backup`, file extensions `.pmworld.json`, `.pmlevel.json`, `.pmproject.json`, `.pmpack.json`, `.pmbackup.json`, schema `$id` `https://pandomat.invalid/schemas/…`, the package name and the `author` of the built-in levels.
- **No compatibility with the old name.** Nothing was published, so there is no migration: on the first start after the update a tester's device begins with an empty profile, and files exported before cannot be imported. The old name remains in the repository only in this decision, in the release notes and in the original file names of the reference images in `assets-manifest.json` (provenance). The local folder and any remote repository are named by the owner.
- An installed app shows the new name after its next update; when exactly is up to the browser.

## PD-044 – A start page with the name in two colours, and calm scenery along the learning path

*Decided on 2026-11-27 by the project owner after the name test page of PD-043: „Auf der Testseite von oben hat mir die Startseite wirklich gut gefallen. Insbesondere die kleinen Animationen und der zweifarbige Schriftzug. Können wir sowas einbauen? Außerdem wäre es schön, wenn wir ein paar Dekorationen hätten und der Lernpfad optisch ansprechender wäre. Die Dekorationen sollen nicht ablenken.“ The details below were proposed by the coding agent. The display font is ADR-111.*

- **The name in two colours:** „Pando“ in dark moss, „mat“ in terracotta, in the rounded display font „Fredoka“. It appears in the header of every page and, large, on the start page.
- **Top of the start page,** above „Dein Panda“ (PD-042): a small garden of 5 × 2 cells (drawn like the gardens of the app since PD-069) with bamboo, golden bamboo, a rock, a bonsai and the panda in the chosen outfit; below it the name, the slogan **„Wenn … dann … Panda!“** and the subtitle „Programmieren mit Automaten“. The garden is a picture only: nothing in it can be clicked, and screen readers hear just the heading „Pandomat“.
- **Small animations, start page:** when the page opens, the objects appear one after the other and the name settles (under a second). After that the panda bobs gently and the bamboo sways in the wind; nothing else moves.
- **Small animations, path map:** the panda at the suggested station bobs gently.
- Every animation stops with „Bewegung reduzieren“ (Reduce motion) or the system setting (PD-010). Animations never move the layout.
- **Scenery along the learning path:** besides bushes, flowers and bamboo there are stone lanterns, pebbles, small ponds and cherry trees. Scenery stands in the side lane; where the way leaves the left lane free, a small piece stands there too. On wide screens there is also larger scenery in the margins beside the way. The chapter titles use the display font.
- **Not distracting:** the scenery is muted in colour and partly transparent, never larger than a station, never animated, and never looks like a station or one of the four v1 objects. Its placement follows the path data alone, so every device shows the same map (ADR-035).

## PD-045 – The demo is turned off

*Decided on 2026-11-27 by the project owner after a first test by a ten-year-old: „Die Automatisierte Vorführung verwirrt mehr als dass sie hilft. Sie ist zu schnell und am ende sieht man gar nicht richtig, was passiert ist. Ich denke, wir sollten die Automatische vorführung komplett deaktivieren. Sowohl wenn wir aus der Lession kommen als auch als Option im Hilfe-Menü. Mach das zu einem Konfigurationsparameter, den wir vielleicht später wieder aktivieren können, falls wir das doch brauchen.“ (The automated demo confuses more than it helps. It is too fast, and at the end you cannot really see what happened. Turn it off completely, both after the introduction and as an option in the help menu. Make it a configuration parameter, so that we can turn it on again later if we need it.)*

- The demo of PD-027 is **not offered** anywhere: not as „Erst zuschauen: Vorführung“ (Watch first: demo) at the end of an introduction, not as „Vorführung ansehen“ (Watch the demo) on the task card, and not in „Hilfe“ (help) under „Ich komme gar nicht weiter“ (I'm completely stuck). The introductions no longer mention it.
- The step-by-step guide (PD-013) and „Ich komme gar nicht weiter“ stay. An introduction before a guide level offers the guide and trying it alone.
- The demo stays built and tested. The switch `FEATURES.guideDemo` in `src/ui/features.ts` brings back every way into it at once; it is a build-time setting, not a setting in the app.

## PD-046 – Every case has its rule; „+ Regel“ is gone

*Decided on 2026-11-27 by the project owner after a first test by a ten-year-old: „Der Knopf „+Regel“ ist einfach zu übersehen. Sollten wir vielleicht einfach alle Regeln die man für die Sensoren braucht instanziieren? Also bei 0,1,2 Sensoren 1,2,4 Regeln mit vorausgefüllten Bedingungen. Egal in einer Regel entfernt dann dynamisch Regeln. Wenn man einen Sensor hinzufügt und wieder entfernt, sollte sich das Verhalten des Automatens nicht ändern.“ (The „+ Regel“ button is too easy to miss. Should we create every rule the sensors need, so 1, 2 or 4 rules with prefilled conditions for 0, 1 or 2 sensors? „egal“ in a rule then removes rules. Adding a sensor and removing it again should not change what the automaton does.) The details below were proposed by the coding agent; the implementation is ADR-112.*

- In a program for the panda, **every state has exactly one rule for every combination of the answers of its sensors**: one rule without a sensor, two with one sensor, four with two, eight with three (with „Bambus?“ (bamboo?) three answers instead of two). „Regel … hinzufügen“ (add rule) and deleting a rule are gone.
- **A new rule has no action and leads to „Stopp“ (stop).** A new program starts with „Zustand 1“ (state 1) and its one rule; every new state comes with its rule. The table shows „keine Aktion“ (no action) and „+ Aktion“ (+ action) below it. *Amended by PD-054 (2026-11-28): only „+ Aktion“ is visible; „keine Aktion“ is read by screen readers.*
- **Selecting a sensor** splits every rule of the state into one rule per answer, right after each other, with the same actions and next state („ja“ (yes) first). The program does exactly what it did before.
- **Removing a sensor** merges the rules that then stand for the same case; the earlier rule in the table wins. Adding a sensor and removing it again gives back the same program, also when „egal“ (any) was set and taken back in between.
- **„egal“** takes over the cases of the other answers: the rules that had them disappear, or shrink if they cover more. An answer instead of „egal“ gives the other answers to a copy of the rule with the same actions and next state. Changing „ja“ to „nein“ (no) swaps the two cases between the rules.
- A state that would need more than 32 rules (PD-007) cannot select another sensor (`LIMIT_EXCEEDED`).
- **Older files** may have cases without a rule or overlapping rules. They load unchanged and keep their warnings and errors (PD-006); „Regel … hinzufügen“ appears only for such open cases. The first edit of the program gives every open case a rule without action that leads to „Stopp“, unless that would change a locked part (PD-034).
- In the graph, a new arrow redirects the first rule of its state that does nothing yet (no action, „Stopp“) to the arrow's target. If every rule already does something, the arrow is refused with `ALL_CASES_HAVE_RULES`.
- Acceptors (PD-012) are not affected: their table has one cell per symbol.
- The built-in guides, introductions and the glossary say so. The level „Spiegelbild“ (mirror image) may now add and remove rules and change next states, because swapping its sensor creates new rules (new revision).
- **Given programs of built-in levels have a rule for every case** (amended 2026-11-27 after the owner's note „In Level 19 muss man doch wieder eine Regel hinzufügen. Sonst gibts das gar nicht.“ (in level 19 you have to add a rule again; otherwise that never happens)): a bug to find is a wrong rule, not a missing one, and a state to complete starts with its rules without actions. „Ergänze: Zurück zum Bambus“ (complete: back to the bamboo) may change the sensors of its open state.

## PD-047 – Introductions look like pages of a book; the task stands out

*Decided on 2026-11-27 by the project owner after a first test by a ten-year-old: „Die Lession-Seiten sind immer noch nicht wirklich von den Aufgabenseiten zu unterscheiden. Ein anderer Hintergrund würde vielleicht helfen, vielleicht hast du noch andere Ideen.“ (The lesson pages still cannot really be told apart from the task pages. A different background might help; maybe you have other ideas.) and „Die Aufgabe könnte auch etwas besser hervorgehoben werden. Bei der ersten Aufgabe ist er da vorbeigescrollt.“ (The task could stand out more. At the first task he scrolled past it.) The details below were proposed by the coding agent.*

- **An introduction is a page of the learning book:** a white page with a blue margin on light blue, lined paper; its head, section numbers and term boxes are blue. Levels keep the sand and moss of the garden. The page kind stays written out as well („Einführung“ (introduction) / „Aufgabe“ (task), PD-035), so the difference never depends on color alone.
- **The task card stands out:** a strong moss frame, a heading band „Aufgabe“ (task) with a flag in the display font, and larger text.

## PD-048 – Introductions: examples to watch, the core first

*Decided on 2026-11-27 by the project owner after a first test by a ten-year-old: „Die Interaktiven Demos in den Lessions hat er nach den ersten beiden immer übersprungen. Vielleicht brauchen wir die gar nicht und ersetzen sie mit einer Animierten Vorführung, ggf kann man sie auch teilweise ganz streichen.“ and „Die Texte in den Lessions sind zu lang. Vielleicht kann man einige Optional machen.“ (He skipped the interactive demos in the lessons after the first two. Maybe we don't need them and replace them with an animated demonstration, or drop some entirely. The texts in the lessons are too long. Maybe some can be made optional.) The coding agent offered options; the owner chose „Animiert statt interaktiv“ (animated instead of interactive) and „Kernsätze + „Mehr lesen““ (core sentences + „read more“). The implementation of the examples is ADR-113.*

- **Examples are watched first.** An example shows a small garden above its program. The panda plays the program slowly, again and again, with a short pause at the end; the table marks the rule in use. „Anhalten“ (pause) stops it. The program is read-only until „Selbst ausprobieren“ (try it yourself); then it can be changed, every change plays at once, and the task „Probier es aus“ (try it) appears. Examples play only while they are on screen. With „Bewegung reduzieren“ (reduce motion) they wait for „Abspielen“ (play).
- **The core first.** Every section of an introduction shows one or two short core sentences. Further explanation and the boxes with the new terms wait behind „Mehr lesen“ (read more). Of 167 paragraphs, 109 (partly shortened) stay visible; nothing was deleted.
- The small worlds to steer in the first chapter stay as they are.

## PD-049 – A failed step shows where it got stuck

*Decided on 2026-11-27 by the project owner, „yes, this is REALLY confusing...“, after a screenshot of „Um den Felsen“ (around the rock): the detour of rule 1 turned down one cell too early and ran into the rock, but the garden showed the panda before the step, in front of the rock, and the table and the status bar showed rule 3, the last step that worked. It looked as if the wrong rule had been used. The coding agent proposed the details below; the implementation is ADR-114.*

- **The garden shows the panda where it got stuck:** after the actions of the failing rule that worked, facing the cell it could not enter. The step plays up to there; the cell that stopped it is marked.
- **The table marks the rule of the failed step** with „hier ging es schief“ (here it went wrong) and a red bar, and the action that did not work with a red frame and „ging nicht“ (did not work). The rule of the step before is no longer marked.
- **The message names the place:** „Schritt 3, Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts“: Der Panda kann nicht vorwärts gehen, …“ (step 3, rule 1 in state 1, 6th action „forward“: the panda cannot move forward). The sentence „Der ganze Schritt wurde rückgängig gemacht.“ (the whole step was undone) is gone; it described the engine, not what the learner sees.
- **The status bar shows the failed step:** its number, „Regel mit dem Fehler“ (rule with the error), the sensors it read, and the actions it carried out with „„Vorwärts“ ging nicht“ at the end.
- The semantics do not change: the step is still rolled back (PD-005), the run ends with an error, results and „Schritt zurück“ (step back) work as before.

## PD-050 – Actions are symbol tiles that move, change and go with one click

*Decided on 2026-11-27 by the project owner. After the debugger fix (PD-049) the owner asked: „Wenn man Aktionen innerhalb einer Regel verschieben könnte (oder ggf sogar in eine andere Regel) und mit einem einzelnen Klick löschen, würde das vielleicht helfen, oder?“ (Would it help if actions could be moved within a rule, or even into another rule, and deleted with one click?) The coding agent proposed one-click removal and moving within a rule, but not into another rule; the owner agreed („ja, mach das so“). The first version (arrows beside each dropdown) changed at once and made the column too wide; the owner asked for an animation („ich bin verwirrt, weil sie das sofort ändert. Können wir das animieren?“) and suggested „vielleicht reicht es nur die Symbole der Aktionen anzuzeigen?“ (maybe showing only the symbols of the actions is enough). Of three options the owner chose „Symbol tiles“. The implementation is ADR-115.*

- The actions of a rule are **tiles with the action's symbol and a short word** („Vorwärts“, „Links“, „Rechts“, „Ernten“, „Pflanzen“), from left to right in the order the panda does them. A tile is a button; screen readers hear „Aktion 2 von Regel 1 in „Zustand 1“: Vorwärts“.
- **Tapping a tile chooses it.** Below the tiles appear „nach links“ (to the left), „nach rechts“ (to the right), „ändern“ (change, opens the action buttons) and „entfernen“ (remove). Each is one click and one undo step. The chosen tile follows a moved action, so „nach links“ can be pressed again.
- **Moving and removing are animated:** the tiles slide to their new place and the moved one lights up. With „Bewegung reduzieren“ (reduce motion) nothing slides.
- Adding stays as it was: „+ Aktion“ / „+ weitere Aktion“ and the row of action buttons. *Amended on 2026-11-28 by the owner („Die Tabellen-Ansicht könnte noch kompakter sein. Insbesondere der „Weitere Aktion“ Knopf sollte wie die anderen „Tiles“ aussehen. Vielleicht kann man auch noch die Abstände optimieren?“ – the table could be more compact; the „Weitere Aktion“ button should look like the other tiles; maybe optimise the spacing):* „+ Aktion“ is a dashed tile right after the last action, the same for an empty and a filled rule; the actions to append or to change to are tiles too, and every rule is a single table row.
- Moving an action into another rule is not offered.
- Given programs that cannot be changed show the same tiles without buttons.

## PD-051 – The other test gardens are checked by themselves

*Decided on 2026-11-28 by the project owner: „Es ist auch ein bisschen unklar, dass man nach bestandener Hauptwelt die anderen Welten testen muss, bevor es weiter geht. Das geht bestimmt besser“ (it is a bit unclear that after passing the main world you have to test the other worlds before you can go on; surely this can be done better). Of two options – check the others automatically, or keep the button and point to it more clearly – the owner chose the automatic check. The implementation is ADR-116.*

- When the run of the chosen garden (or example word) **passes**, the app checks every other test garden at once, without animation. The green result says what came out: **„Auch alle anderen Gärten klappen.“** (all other gardens work too) – then the level is completed as before – or **„Aber „‹Garten›“ klappt noch nicht.“** (but ‹garden› does not work yet) with the button **„„‹Garten›“ ansehen“** (look at ‹garden›), which shows that garden with its result and „… debuggen“.
- A failed run checks nothing else: first the chosen garden has to work.
- The button „Alle Gärten testen“ (test all gardens) and the hint that unlocked it are gone. The help points to „… ansehen“ when the chosen garden passed and another one did not. Acceptor levels work the same way with their example words („Dieses Wort ansehen“).
- Levels with one test garden are unchanged.
- *Amended by PD-064 (2026-11-28):* when another garden fails, the result is no longer green but red with the title „Noch nicht ganz!“ (not quite yet).

## The UX round of 2026-11-28 (PD-052 to PD-064)

On 2026-11-28 the project owner asked for a UX review with prototypes. The coding agent built ten prototypes on the branches `proto/01a-debugger-compact` … `proto/10-celebration` – three of them (1, 2, 4) in two variants A and B – and a combined branch `proto/00-combined`; each prototype listed its changes on the start page. The owner answered for each prototype; the records below quote that answer. Every detail not quoted was proposed by the coding agent and is part of the prototype the owner approved, unless the record says otherwise.

## PD-052 – A compact debugger bar that states the level's verdict

*Decided on 2026-11-28 by the project owner: „1A finde ich gut“ (I like 1A). Variant 1B – one verdict such as „Fast!“ (almost) with „debuggen“ (debug) as the headline of the bar, no red result box under the garden and no „Start“ in levels – was not chosen. The implementation is ADR-117.*

- The debugger bar shows only its buttons, a short verdict and the step („Schritt 4“ – step 4). Field, state, last rule, sensors read, actions carried out and the history slider wait behind **„Mehr“ (more)**; „Weniger“ (less) folds them again. This applies in levels and in the sandbox; on phones „Mehr“ stands next to the buttons.
- **In a level**, once the run of the shown garden has ended, the bar states the level's verdict on that garden instead of the bare run status: „✓ Geschafft“ (done), „✗ Ziel nicht erreicht“ (goal not reached), „✗ Zu viele Schritte“ (too many steps) or „✗ Fehler: ‹Problem›“ (error: for example „Felsen im Weg“ – rock in the way); for example words „✓ Urteil stimmt“ / „✗ Urteil stimmt nicht“ (verdict right / wrong). A run that stopped normally but missed the goal never shows a green tick any more; before, the bar said „Normal beendet – Stopp erreicht“ (ended normally – stop reached) in green. While a run goes on and after „Stopp“, the bar shows the run status as before. The verdict is written out; colour and symbol only support it (PD-010).
- In a level the error message stands only in the red result box below the garden; in the bar it moves behind „Mehr“. When a run ends, the result box scrolls into view above the bar. The sandbox has no result box and keeps the error message in the bar.

## PD-053 – Phones show each rule in two lines

*Decided on 2026-11-28 by the project owner: „2A ist gut, allerdings ist der Text "keine Aktion" zu lang. Braucht man den überhaupt?“ (2A is good, but the text „keine Aktion“ is too long. Do we need it at all?) Variant 2B – a narrower one-line table with shortened names („1“ instead of „Regel 1“) and a fading edge – was not chosen. The question about „keine Aktion“ is PD-054. The implementation is ADR-118.*

- On phones (up to 600 px width) every rule of the table takes two lines: line 1 holds the rule, its conditions and its action tiles; line 2 says **„→ weiter mit ‹Folgezustand›“** (→ continue with ‹next state›) with the choice of the next state. The column „Folgezustand“ (next state) is gone there.
- With one sensor the table fits on a phone without scrolling sideways. With many sensors only line 1 scrolls sideways; the next state always stands at the left and stays visible.
- Wider screens keep one line per rule (PD-050).

## PD-054 – An empty rule shows only „+ Aktion“

*Decided on 2026-11-28 by the project owner with the question „Braucht man den überhaupt?“ (do we need it at all?, PD-053); the coding agent proposed to keep the words for screen readers. Amends PD-046.*

- A rule without an action no longer shows „keine Aktion“ (no action). The dashed tile „+ Aktion“ (+ action) after it shows that the rule does nothing yet. Screen readers still hear „keine Aktion“.
- Given programs that cannot be changed show an empty rule without the words too.
- In the graph, the arrow of a rule without an action shows only its condition, without a chip „keine Aktion“ (PD-061).

## PD-055 – Mistakes are told from the panda's view; unmet goals are counted

*Decided on 2026-11-28 by the project owner on prototype 6 (a flag on every goal cell in the garden, texts relative to the panda): „6 ist zu viel. Fahnen auf jedem Zielfeld brauchen wir nicht. Koordinaten nur im Screenreader ist gut. Verbessertes Fehlerfeedback wenn etwas vergessen wurde ist gut.“ (6 is too much. We don't need flags on every goal cell. Coordinates only for the screen reader is good. Better feedback when something was forgotten is good.) That the goal coordinates stay visible was decided by the coding agent (last point).*

- **No goal flags.** The garden marks no goal cells, as before.
- **A failed action is told relative to the panda:** „Vor dem Panda liegt ein Felsen. Er kann nicht vorwärts gehen.“ (there is a rock in front of the panda; it cannot move forward), „Der Bonsai vor dem Panda lässt sich nicht schieben. Dahinter ist kein Platz.“ (the bonsai in front of the panda cannot be pushed; there is no room behind it), „Unter dem Panda wächst kein Bambus. Er kann hier nichts ernten.“ (no bamboo grows under the panda; it cannot harvest anything here), „Unter dem Panda wächst schon Bambus. Ein zweiter passt nicht hin.“ (bamboo already grows under the panda; a second one does not fit). When it happened stays in front („Schritt 3, Regel 1 in „Zustand 1“, 6. Aktion „Vorwärts“: …“, PD-049). The cell („(Feld 2 | 1)“) is read only by screen readers. This applies to the result box, to „Erkläre den Fehler“ (explain the error) in „Hilfe“ and to direct control; the debugger details and the sandbox keep the message with the cell.
- **Unmet goals are grouped and counted:** position goals of the same kind share one line that names their cells – „Auf 2 Feldern fehlt noch Bambus: (1 | 1), (2 | 1).“ (bamboo is still missing on 2 cells: …), „Der Panda soll auf Feld (2 | 1) stehen.“ (the panda should stand on cell (2 | 1)), „Auf einem Feld fehlt noch ein Bonsai: (4 | 0).“ (a bonsai is still missing on one cell). A level with a single goal of that kind says it as a wish: „Auf Feld (3 | 2) soll Bambus wachsen.“ (bamboo should grow on cell (3 | 2)). Other goals („Kein Bambus übrig“ – no bamboo left …) keep their text. The prefix is **„Noch nicht geschafft:“** (not done yet) instead of „Nicht erfüllt:“ (not met). „Warum klappt es nicht?“ (why doesn't it work?) in „Hilfe“ uses the same lines.
- **Goal coordinates stay visible.** Rationale: without flags in the garden, the coordinates are the only way the text can say *which* cell is meant; „Auf 2 Feldern fehlt noch Bambus.“ alone would leave the child guessing. An error, in contrast, happens where the panda stands, and the garden shows that place (PD-049), so its cell is not needed on screen.

## PD-056 – The panda is sad when the goal was missed

*Decided on 2026-11-28 by the project owner during the UX review: „Außerdem sollte der Panda traurig sein, wenn er fertig ist aber es nicht geklappt hat. nicht glücklich“ (also, the panda should be sad when it is done but it did not work out – not happy). Until then the panda jumped for joy after every normal halt, also when the goal was missed. The pose and the rain cloud were proposed by the coding agent. The implementation is ADR-119.*

- **In a level** the panda jumps for joy after a normal halt only when the garden passes. When the program stopped normally but the goal was missed, the panda is **sad**: its head hangs a little lower, its eyes look down, its eyebrows are sad, it frowns and a tear runs down its cheek; a small grey rain cloud with two drops floats above its head, so it can be seen from behind too. The panda stays sad until the next run or reset. Until the result is shown, it neither jumps nor is sad.
- When the chosen garden passes but another one fails (PD-064), the panda in the chosen garden is happy: that garden worked.
- An error (star „!“) and the step limit („Zz“, ADR-077) are unchanged.
- The sad panda exists in every outfit (PD-042) and in every view, and is a still picture, so it shows with „Bewegung reduzieren“ (reduce motion) too.
- The sandbox has no goals: there the panda keeps jumping for joy after a normal halt.

## PD-057 – A level fits on one screen

*Decided on 2026-11-28 by the project owner: „3 ist klasse“ (3 is great). The implementation of the garden height is ADR-120.*

- **Wide screens (from 1024 px):** the garden is only as tall as the space left on the screen, at most half the screen height, so the task, the garden, its test button right below it and the debugger bar are visible together. On a low screen the garden stays readable and the page scrolls.
- **Direct control (PD-020):** the task and „Hilfe“ stand on the left, the garden with its steering buttons on the right, so the child presses „Vorwärts“ (forward) and sees the panda at the same time.
- **„Was passiert?“ (what happens?):** the card „Deine Vorhersage“ (your prediction) stands on the right below the given program, beside the garden, so the question and the cell to tap are on one screen.
- **Flat beds** of acceptor levels take only the height their full-size cells need, which leaves room for the test button.
- Narrower screens are unchanged.

## PD-058 – „Weiterspielen“ on the start page and „Zu meinem Panda“ on the map

*Decided on 2026-11-28 by the project owner: „4A ist gut“ (4A is good). Variant 4B – the path map shows only the chapter in which the panda waits, finished and later chapters folded into one line each – was not chosen. The implementation is ADR-121.*

- Under the name and the subtitle, the start page has a large button **„Weiterspielen: Level n „‹Titel›““** (continue playing: level n …) with the panda in the chosen outfit. It leads to the station where the panda waits on the path map: the first main level not completed, or its introduction while that is unread. Below it stand the chapter („Kapitel 2: Erste Programme“) and, before an introduction, „Zuerst kommt eine kurze Einführung.“ (a short introduction comes first). A child who has not started yet sees **„Los geht's: Level 1 „…““** (let's go); after the whole main path, „Alles geschafft! Zum Lernpfad“ (all done! to the learning path).
- „Dein Panda“ (your panda, PD-042) moves below the cards „Lernen“ (learn) and „Sandbox“.
- The **path map** scrolls to the panda's station when it opens; with reduced motion it jumps instead of gliding. A child who has not started yet stays at the top.
- While the panda's station is out of sight, a floating button **„Zu meinem Panda“** (to my panda) at the bottom right brings it back; its arrow points up or down.

## PD-059 – Quiet chrome around the level

*Decided on 2026-11-28 by the project owner: „5 ist gut“ (5 is good). The implementation of the two small menus is ADR-122.*

- **The backup notice** („Deine Arbeit wird automatisch in diesem Browser gespeichert …“ – your work is saved automatically in this browser …) appears only under „Einstellungen und Hilfe“ (settings and help) and „Projekte“ (projects), where backups are made, not on every page. The coding agent chose this over „once after the first level“: there it can always be found and it never interrupts learning. The warnings that nothing can be saved or that the data is read-only stay on every page.
- **The save status** is a small cloud icon next to the name (with a tick when saved). Its text („Gespeichert …“ – saved …) is the tooltip and is read by screen readers. Only problems – „Speichern fehlgeschlagen“ (saving failed), „Schreibgeschützt“ (read-only), „Nicht gespeichert“ (not saved) – stay visible as words.
- **„Mehr“ (⋯) in the level header**, next to „Level neu beginnen“ (restart level), holds what adults need: whether the level is built in („Eingebautes Level (schreibgeschützt)“ – built-in level, read-only) or one's own, one sentence about it, and „Als eigenes Level kopieren“ (copy as own level) or „Level bearbeiten“ (edit level). Escape or a click beside it closes it.
- **Phones (below 768 px):** the main navigation waits behind a button **„Menü“** (menu) that opens the links as a list of tiles; before, the row was cut off at „Level …“. Name, cloud and „Menü“ share one row. The menu closes on Escape, on a click beside it, on a chosen link and when the page changes. Wider screens keep the row of links.

## PD-060 – A slim guide bar; the step stands in the bubble

*Decided on 2026-11-28 by the project owner: „7 ist gut“ (7 is good). Amends PD-013. The implementation is ADR-123.*

- While a guide runs – in a guide level (PD-013) or after „Ich komme gar nicht weiter“ (I'm completely stuck) in a level with a guide – a slim bar replaces the large card: **„Hilfe ▾“** (help) and an X („Anleitung ausblenden“ – hide guide – in guide levels, „Hilfe schließen“ – close help – otherwise). The step itself, „Schritt n von m“ (step n of m) and its buttons („Weiter“ – next, „Zur Tabelle“ – to the table …) stand in the blue bubble next to the marked control; when the control is not on the page, they stand in the bar.
- „Hilfe ▾“ opens the full help; **„Kleiner ▴“** (smaller) folds it back into the bar.
- The explanation is one line – „Der gelbe Rahmen zeigt, wo du klickst. Der blaue Kasten sagt, was du tust.“ (the yellow frame shows where you click; the blue box says what you do) – and appears only the first time a guide runs in the profile. The help that opens by itself in the first program level (PD-009) says only „Wähle eine Frage. „Ich komme gar nicht weiter“ zeigt dir den nächsten Schritt.“ (choose a question; „Ich komme gar nicht weiter“ shows you the next step) instead of two paragraphs.
- On phones and tablets (below 1024 px) the open help of a level with a guide is a sheet from the bottom over the page, so the table no longer slides down; Escape folds it. Levels without a guide keep their help card.
- The demo (turned off, PD-045) keeps its own card.

## PD-061 – Rule labels in the graph are chips, without an arrow

*Decided on 2026-11-28 by the project owner: „8 ist gut, ich denke sogar, dass man sich den kleinen Pfeil der "Aktion" symbolisieren kann auch noch sparen kann“ (8 is good; I even think the small arrow that stands for the action can be left out too). The implementation is ADR-124 (labels) and ADR-125 (zoom).*

- The label of a rule's arrow shows its conditions as chips: the sensor's name with a green „ja“ (yes, with a tick), a red „nein“ (no, with a cross) or a dashed „egal“ (any); a rule without sensors shows a pale „immer“ (always). Below them stand the actions as the same symbol tiles as in the table (PD-050). There is **no arrow** before the tiles and no chip „keine Aktion“ (PD-054). The text is at least 14 px. Screen readers hear the rule as a sentence, as before.
- Labels avoid each other: an arrow bends away from the labels drawn before it instead of covering them, wherever a bend can do that without crossing a state.
- The diagram grows with its area, up to 160 %, and starts no smaller than 65 %, so it stays readable. What does not fit is reached by moving the diagram; **„Ganzes Diagramm zeigen“** (show the whole diagram) at the bottom left shows everything. On phones a large diagram therefore starts at the left, where the start state is.
- Acceptor diagrams keep their text labels.

## PD-062 – A calm sandbox with every garden option in sight

*Decided on 2026-11-28 by the project owner: „9 ist an sich gut, die Startgärten brauchen wir nicht. Beim Garten... bin ich mir unsicher ob klar genug ist, dass man die Größe ändern kann. Vielleicht sollte man doch alle Optionen immer sehen?“ (9 is good in itself; we don't need the starter gardens. With „Garten …“ I'm not sure it is clear enough that you can change the size. Maybe one should see all options after all?) The prototype had three starter gardens for an empty garden and a menu „Garten ⋯“; both were left out.*

- The seven tools – „Panda setzen“ (place the panda), „Felsen“ (rock), „Bonsai“, „Grüner Bambus“ (green bamboo), „Goldener Bambus“ (golden bamboo), „Entfernen“ (remove), „Verschieben“ (move) – form one row of pictures.
- The turn buttons are called **„Panda links drehen“** and **„Panda rechts drehen“** (turn the panda left/right) instead of „Links drehen“ and „Rechts drehen“, which read like the program's actions. „Rückgängig“ (undo) and „Wiederholen“ (redo) are small picture buttons; their names stay as tooltips and for screen readers.
- **„Raster anzeigen“** (show grid), **„Größe ändern …“** (change size), **„Neuer Garten …“** (new garden), **„Garten exportieren“** and **„Garten importieren“** (export / import garden) are always visible in one group „Garten“, so a child sees that the garden can change its size. There are no starter gardens.
- The list „Objekte im Garten“ (objects in the garden) is read only by screen readers, as on the level page.
- The same garden editor edits the test gardens of own levels („Level erstellen“).

## PD-063 – Celebration: first the panda arrives, then „Super, geschafft!“

*Decided on 2026-11-28 by the project owner: „10 ist gut“ (10 is good). Amends PD-026. The implementation is ADR-126.*

- „Super, geschafft!“ (great, done!) appears only after the panda has arrived: after the animation of the last step and a short pause; with reduced motion at once.
- It no longer covers a dimmed page: on wide screens it stands next to the garden, on phones as a bar at the bottom, so the panda at its goal stays in sight.
- The happy panda in the chosen outfit jumps, and bamboo leaves fly (no leaves with reduced motion).
- A line shows the progress on the learning path, for example **„12 von 63 Leveln geschafft“** (12 of 63 levels done), with a small path bar. It counts completed levels like the chapters on the map; it is no score (PD-021).
- The buttons, their order (PD-035) and the focus on „Weiter mit …“ (continue with …) are unchanged; Escape closes it like „Hier bleiben“ (stay here).

## PD-064 – A partial pass is not green

*Decided on 2026-11-28 by the project owner on PD-051, with a screenshot: „Wenn die Hauptwelt gelöst ist aber Welt 2 nicht, ist das Feedback grün. es ist visuell unklar, dass es einen Fehler gibt“ (when the main world is solved but world 2 is not, the feedback is green; visually it is unclear that something is wrong). The details were proposed by the coding agent. Amends PD-051.*

- When the chosen garden (or example word) passes but another one fails, the result box is **red with a cross** and the title **„Noch nicht ganz!“** (not quite yet) instead of the green „Bestanden!“ (passed). Its text and the button „„‹Garten›“ ansehen“ (look at ‹garden›) stay as in PD-051.
- Green with a tick stays for a pass while no other garden fails.
- The tab of the chosen garden keeps its ✓, and its panda is happy (PD-056): that garden worked.

## PD-065 – Resetting the learning path resets everything learned on it

*Decided on 2026-11-29 by the project owner on the question ADR-123 left open: „„Lernpfad zurücksetzen“ should reset all progress regarding the Lernpfad but should keep other account settings and custom created levels.“ Amends PD-025; implemented in ADR-084.*

- „Lernpfad zurücksetzen“ (reset the learning path) resets everything that belongs to the learning path of the active profile: the progress and the programs of the levels (PD-025), and everything the path shows only once – the first-run tour, both program helps, the introductions and the one-line explanation of the slim guide bar (PD-060).
- The settings of the profile stay: the outfit under „Dein Panda“ (your panda, PD-042) and „Mehr Hilfe anzeigen“ (show more help). Device settings such as „Bewegung reduzieren“ (reduce motion) are not touched. Sandbox projects, custom levels with their reference solutions and the other profiles stay, as before.

## PD-066 – Pandomat in English too

*Decided on 2026-12-02 by the project owner after the repository went public: „Können wir außerdem eine englische Übersetzung hinzufügen?“ (can we also add an English translation?), answered with „App komplett“ (the whole app). Extends the v1 scope, which had German only; implemented in ADR-128.*

- The whole app is available in English: interface, error messages, all built-in levels with stories, hints and guides, the introductions of the „Lernbuch“ (handbook), the glossary, the learning path and the retold tasks. German stays the source language; English is a translation of it.
- **British English** for children aged 10–12, with one binding terminology: sensor, action and button names are the same in the interface and in every text that quotes them.
- **Which language:** a language chosen in the settings wins. Otherwise the app starts in the first browser language it has, and in English for every other language, because more visitors read English than German.
- **Where to choose:** „Einstellungen und Hilfe“ (settings and help) has a section „Sprache · Language“ – its heading names both languages – with „Wie der Browser“ (like the browser), „Deutsch“ and „English“, each language named in itself. The choice holds for the device and every profile, like „Bewegung reduzieren“ (reduce motion). Switching reloads the app; no work is lost.
- Nothing stored depends on the language: progress, programs and levels keep their ids and revisions. Texts that a learner typed or that were copied into the learner's work (state names of a start program, an own level duplicated from a built-in one) stay in the language they were written in.
- Not translated: the name „Pandomat“, the install manifest and the page description for search engines (one per app; they stay German), and levels or packs made by others.

## PD-067 – A garden with more than one look

*Amended by PD-068 (2026-12-03): the number of shapes, how many of them a level uses, the place of the decoration and the bamboo's side are now chosen in the settings.*

*Decided on 2026-12-03 by the project owner: „Kannst du ein paar Vorschläge für spannendere Visuals ausarbeiten? Ein paar Dekorationen und spannendere Sprites für die Felsen, Bambus und Bonsai wären gut. Der Boden sollte vielleicht auch nicht einfarbig sein.“ (Can you work out a few proposals for more exciting visuals? Some decorations and more exciting sprites for the rocks, bamboo and bonsai would be good. Maybe the ground should not be one colour either.) From a comparison page the owner chose B1, F0–F3, M0, K0, K2, K3 and D1, with the notes „Geharkter Sand wirkt zu unruhig, Steinplatten und Holzbohlen brechen die ‚Pflanzen‘-Metapher“ (raked sand looks too busy, stone slabs and planks break the "plants" metaphor), „Für den Rand hat man vermutlich selten Platz und die Animationen sind viel zu viel“ (there is rarely room for the edge, and the animations are far too much), „Die untere Kante der Steine sollte gleich ausgerichtet sein“ (the bottom edge of the stones should be aligned the same) and „Kirschblüten könnten weitere kleine Dekos wie in D1 sein“ (cherry blossoms could be more small decorations as in D1). Implemented in ADR-129.*

- **Ground:** sand with a fine grain; each cell has one of four close sand tones instead of the two-tone checkerboard. No raked sand, stone slabs or planks.
- **Rocks:** four shapes – the rock with moss as before, a flat boulder, two stones, a tall rock with a moss cushion. All stand on one ground line, so their bottom edges are aligned; each fits into its cell.
- **Bonsais:** three shapes – the bonsai in a terracotta pot as before, a pine with cloud-shaped foliage in a blue bowl, a maple in autumn colours in a light pot. All pots stand on one ground line inside their cell.
- **Bamboo** keeps its single shape and size (the blossom rules of the visual guidelines are unchanged).
- **Which shape:** a rock gets its shape from its cell, a bonsai from its place in the level's list of bonsais; the bonsais of one garden take turns through the shapes. A pushed bonsai keeps its shape. The shape has no meaning in the game: sensors, rules and checks see one rock and one bonsai.
- **Small decoration:** pebbles, a grass tuft, a leaf, cherry-blossom petals and small flowers. At most one piece in a corner of about four in ten cells, smaller than a quarter of a cell and pale, under every object; it depends on the world size only and never moves.
- **Not adopted:** decoration around the garden and animations. Further variants are shown to the owner in a second comparison round; adopting them is a later decision.

## PD-068 – Choosing how varied the garden looks

*Amended by PD-069 (2026-12-03): the decoration grows in patches of one theme each, every level has more of it, and the orange leaf is gone.*

*Decided on 2026-12-03 by the project owner after the second comparison page, choosing F5, F8, K4, K6, K7, D2, D4, D5, D6, V2 and V4: „Die Bodenvariationen sind kein Problem, auch die Steine halte ich für unproblematisch (solange sie grau und rundlich bleiben). Aber ich denke, es sollte nicht mehrere verschiedene Bonsai-Varianten in einem Level geben. Zwischen Leveln kann sich die Variante aber ändern.“ (The ground variations are no problem, and I think the stones are unproblematic too, as long as they stay grey and roundish. But there should not be several bonsai variants in one level; between levels the variant may change.) „Die Bodendekorationen sollten nicht auf die Ecken beschränkt sein, und es sollte optisch klar sein, dass es sich dabei um Dekorationen und nicht Markierungen handelt.“ (The ground decorations should not be restricted to the corners, and it should be visually clear that they are decorations and not markings.) „Können wir sowohl für die Bodendekorationen als auch die anderen Variablen erstmal Optionen in den Einstellungen einbauen? Boden-Dekorationen in 5 Stufen bezüglich Menge, Fläche pro Tile und Variabilität. Steine und Bonsai: Stufe 1, Stufe 2: 1 Variante pro Level, Stufe 3: max 3 Varianten pro Level, Stufe 4: maximale Vielfalt. Default: Steine = 3, Bonsai = 1, Boden muss ich mir noch mehr anschauen.“ (Can we first build options into the settings for the ground decorations and the other variables? Ground decorations in 5 levels of amount, area per tile and variability. Stones and bonsai: level 1, level 2: one variant per level, level 3: at most three variants per level, level 4: maximum variety. Default: stones 3, bonsai 1; the ground I still have to look at more.) Amends PD-067; implemented in ADR-130.*

- **More shapes:** rocks also as a cairn and as a rock with a fern (six shapes, all grey and roundish); bonsais also as a cherry in blossom in a dark bowl, an azalea with flowers in a yellow bowl and a ginkgo in a square pot (six shapes). Ground decoration also as a cherry blossom, a seedling, a ginkgo leaf and a moss cushion (nine kinds; eight since PD-069 removed the orange leaf).
- **„Garten“ (garden) in „Einstellungen und Hilfe“:**
  - „Felsen“ (rocks) and „Bonsais“: „Immer gleich“ (always the same: the original shape only), „Eine Form je Level“ (one shape per level), „Bis zu drei Formen je Level“ (up to three shapes per level), „Alle Formen“ (all shapes). From the third level on, rocks and bonsais may also face the other way. Bonsais of one level take turns through the level's shapes.
  - „Deko auf dem Boden“ (decoration on the ground): „Keine“ (none), „Wenig“ (a little), „Etwas“ (some), „Viel“ (a lot), „Sehr viel“ (lots) – each level has more pieces, larger pieces and more kinds.
  - „Bambus auch seitenverkehrt zeigen“ (also show bamboo the other way round): each bamboo clump may face either way; shape and size stay the same.
  - A small example garden shows the choice at once; „Anderes Beispiel“ (another example) shows it for another level.
- **Defaults:** rocks „Bis zu drei Formen je Level“, bonsais „Immer gleich“, decoration „Etwas“ (chosen by the coding agent until the owner decides), bamboo mirrored.
- **A level** is the unit: all its test gardens share their shapes and decoration; another level may look different. Views outside a level (sandbox, introductions, start page) choose by the size of the world.
- **Decoration** lies at free positions, turned and of different sizes, also across cell borders, so it never looks like a mark of a cell; it stays inside the garden and under every object. *(Where it lies and how much: PD-069.)*
- The choice holds for the device and all its profiles, like „Bewegung reduzieren“ (reduce motion). It changes only pictures.

## PD-069 – Ground decoration in patches, and more of it

*Decided on 2026-12-03 by the project owner after looking at the settings: „Ich denke viel ist noch nicht viel genug. Außerdem sollte die Deko nicht komplett zufällig sein, vielleicht gibt es in einer Ecke mehr Kirschblüten und dafür woanders mehr Steinchen. Kannst du dir da sinnvolle Verteilungen ausdenken?“ (I think „Viel“ is not enough yet. Also the decoration should not be completely random; maybe there are more cherry blossoms in one corner and more pebbles somewhere else. Can you think of sensible distributions?) and „Außerdem finde ich die orangenen/braunen Blätter als Bodendeko eher störend. Der Rest sieht grundsätzlich gut aus.“ (Also I find the orange/brown leaves as ground decoration rather distracting. The rest basically looks good.) The themes and amounts were worked out by the coding agent. Amends PD-068; implemented in ADR-131.*

- **Patches of a theme:** decoration grows in patches spread over the whole garden, each of one theme, denser in its middle: a gravel bed (pebbles, some grass), moss (moss cushions, seedlings), a meadow (grass, small flowers), under a cherry tree (petals spread wide, a few whole blossoms) and ginkgo leaves. Neighbouring patches have different themes, so one corner has cherry petals and another pebbles. Between the patches lie a few single pebbles or tufts.
- **More with each level:** „Wenig“ has a few small patches of the two calmest themes (gravel and moss), „Etwas“ more patches and also meadow and cherry, „Viel“ a patch every two to three cells of all five themes (about two pieces per cell), „Sehr viel“ about four pieces per cell. Pieces grow from about a fifth of a cell at „Wenig“ to up to two fifths at „Sehr viel“.
- **No orange leaf:** the orange-brown leaf is no longer decoration; the yellow ginkgo leaf stays.
- **Only lying pieces turn** *(added on 2026-12-03 by the project owner: „Vielleicht wollen wir nicht alle Bodendekorationen drehen? Blätter und Steine machen Sinn, Klee schon weniger.“ – maybe we don't want to turn all ground decorations? Leaves and stones make sense, clover less so)*: pebbles, petals, cherry blossoms, ginkgo leaves and the flat flowers point in any direction; grass, seedlings and moss grow upright, lean at most about 9° and may face the other way.
- **The start page garden** looks like the gardens of the app *(added on 2026-12-03 by the project owner: „Auf der Startseite sehe ich noch das alte Layout.“ – on the start page I still see the old layout)*: sand tones and grain, the shapes and the decoration of the chosen garden style, always the same for the start page.
- **Unchanged:** a level keeps its decoration in all its test gardens, pieces lie turned and across cell borders under every object, and a patch at the edge continues on the other side, like the garden itself. The default stays „Etwas“ until the owner decides.

## PD-070 – „Lücke“ instead of „leer“ for the symbol without bamboo

*Decided on 2026-12-05 by the project owner after a tester without a computing background was confused by the empty word and the word made of one empty square („Außerdem verwirrt sie der Unterschied zwischen einem leeren Wort und dem Wort, das nur ein leeres Feld enthält.“). Of the proposed fixes the owner chose the new name together with a visible bed (PD-072) and deferred replacing gaps by golden bamboo. Amends PD-041.*

- The acceptor symbol `none` is shown as **„Lücke“** (gap): in the table („bei Lücke“), the graph, the word list, the word editor („Lücke anhängen“), the debugger and all texts of the chapters „Wörter und Sprachen“ and „Bunte Beete“. Alphabets read „Lücke und Bambus“ and „Lücke, grün und golden“.
- **„leer“ is left only for the empty word.** The word list spells it out as „leeres Wort“ instead of „(leer)“.
- The glossary gets the term „Lücke“; it is introduced with „leeres Wort“ side by side in „Ja oder Nein? Von Hand“ (PD-071).
- Unchanged: identifiers (`none`, `WordSymbol`), files, level ids and revisions (texts are display text, ADR-055), and „leer“ for an empty cell of a garden outside acceptor beds (world editor, cell descriptions, Mealy level texts).
- English: „gap“ and „empty word“.

## PD-071 – Acceptors are introduced one new thing per level

*Decided on 2026-12-05 by the project owner („B, make it so“) after the same tester feedback: the rules of the first acceptor looked different from before, and „Das erste Zeichen“ changed the rule form, the language and needed two traps at once. Of three orders proposed by the coding agent the owner chose the one that judges the bridge level's language by hand first.*

- The chapter „Wörter und Sprachen“ starts with: „Ja oder Nein?“ (Mealy bridge: word, symbol), „Ja oder Nein? Von Hand“ (the **same language** judged by hand; example words instead of test gardens, „Lücke“ and the empty word, language), „Irgendwo ein Bambus“ (the same language as the first acceptor: the rule form and the end-of-word rule), „Das erste Zeichen“ (a new language with two traps).
- „Ja oder Nein? Von Hand“ gets revision 2 for its new words; its introduction explains in its own section why the test gardens are now called „Beispielwörter“.
- A level that judges words by hand has no program: no table, graph, debugger or help stage (`judgesByHand`). The card „Neu in diesem Level“ therefore opens „Irgendwo ein Bambus“.
- Answering a word question moves on to the next open question, so the garden shows the word that is read next.

## PD-072 – Beds of soil and a flag show where a word is

*Decided on 2026-12-05 by the project owner after a visual mock-up („Wir müssten Beetfelder und die Zielflagge sauber einführen, aber das sieht gut aus.“ – we would have to introduce the beds and the flag properly, but it looks good). Proposed by the coding agent together with PD-070, because the old beds drew the empty word and a word of one gap with the same sand cells.*

- In an acceptor bed the ground is **grass**. Every symbol of the word lies on its own **bed of soil**; a „Lücke“ is an empty bed. The end-of-word cell shows a small **flag**; the rock follows behind it.
- **The empty word has no bed of soil at all:** the panda starts at the flag. So the number of beds is the length of the word.
- A bed shows **no wrap**: no faded copies at the edges and no dashed wrap line (the rock breaks the ring, concept §2.2), no grid, and no decoration on the row of the word.
- The same picture everywhere: the word list and the word bar show a „Lücke“ as a small soil bed, and „Ende“ in the word bar carries the flag. Gardens of Mealy levels do not change.
- **Introduced** in „Ja oder Nein? Von Hand“ (section „Lücke oder leeres Wort?“) with a picture of the empty word, „Lücke“ and „Bambus, Lücke“ as beds, each with its number of symbols.
- The flag is scenery, not a game object: it is not in the world format, the sensors do not see it, and it is drawn from the word length only.

## PD-073 – Acceptor rules „Ausführlich“ by default, „Kurz“ as a choice

*Decided on 2026-12-05 by the project owner after tester feedback that the rules of the first acceptor looked different from before: „ggf könnte man schon bei L34 die neue Ansicht einführen, aber standardmäßig die alte Ansicht lassen. Es sollte gut erklärt werden, wie man von einer Ansicht zur anderen kommt. Gesperrte Regeln hatten wir ja vorher schon. Das ist einfach eine kürzere Schreibweise.“ and „ob kurz oder lang sollte in die Einstellungen, standardmäßig ist Lang. Wenn man die „nicht standard“ Ansicht ausgewählt hat, hat man die Option, diese zum Standard zu machen (ohne in Einstellungen zu wechseln).“ Implemented in ADR-132.*

*Superseded in part by PD-076 (2026-12-06): „Ausführlich“ became the two views „Mit Sensoren“ and „Mit Zeichen“; there is no standard and no „Als Standard verwenden“ – the view last chosen is kept; „Kurz“ is introduced in „Das letzte Zeichen“.*

- **„Ausführlich“ (in full) is the standard:** the rules of an acceptor look like the table of every other program (in help stage 1 with the sensors „Auf Bambus“ and „Felsen vorne“, PD-075) – per state the fixed sensor „Zeichen“, one row per symbol („Regel 1“, „Regel 2“, …) with the locked action „Vorwärts“ and the „Folgezustand“, and a row „Wortende“. The help stages still decide what is shown (PD-012): from help stage 2 the column „Aktion“ is gone, from help stage 3 the row „Wortende“ holds the switch „Ja-Zustand“.
- **„Kurz“ (short)** is the card view of ADR-040: one card per state, „bei … → weiter mit …“. It is a shorter way of writing the same rules, never different rules.
- **Switching** with „Regeln anzeigen: Ausführlich | Kurz“ above the table. While the view that is not the standard is shown, „Als Standard verwenden“ (Make this the standard) next to it makes it the standard. In „Einstellungen“ → „Darstellung“ the standard is chosen as „Regeln eines Akzeptors“. The standard belongs to the profile, like „Mehr Hilfe anzeigen“.
- **Introduced in „Das erste Zeichen“:** its introduction shows one state in both views side by side and says where the switch is. Before it the switch is not offered and the rules are always written out in full.

## PD-074 – The start page names the version and the commit it was built from

*Decided on 2026-12-05 by the project owner: „ich würde gerne auf der Startseite klein die jeweilige Version sehen (damit ich weiß, ob ich die aktuelle Version sehe)“. The same day the owner kept deploying every state of `main` („doch jeden main-stand deployen“), so the version number alone does not tell two deployed states apart.*

- **Small at the bottom of the start page**, below the privacy note: „Version 1.0.0-rc.1 · Stand 05.12.2026 · 391db61“ (as of) – the version from `package.json`, the date of the commit and its short hash. The same line stands in „Einstellungen“ → „Hilfe“. Other pages do not show it.
- **The commit, not the build time:** two builds of the same commit show the same line, and the hash can be looked up on GitHub.
- **Without Git** (e.g. built from a source archive) only „Version …“ is shown.

## PD-075 – In help stage 1, „Ausführlich“ names the sensors „Auf Bambus“ and „Felsen vorne“

*Decided on 2026-12-06 by the project owner: „In der ausführlichen Ansicht für den Akzeptor sollte es die beiden Sensoren für Bambus und Fels vorne geben“, with the sketch „Bambus | Fels vorne | Aktion | Folgezustand“ – „ja | nein | vorwärts | offen“, „nein | nein | vorwärts | offen“, „egal | ja | keine | ja/nein“. Details chosen in answers to questions: only the next state is chosen; only in help stage 1; „Bambus?“ with two kinds of bamboo; the sensor names of every table. Amends PD-073; implemented in ADR-132.*

*Superseded in part by PD-076 (2026-12-06): the sensor table is the view „Mit Sensoren“, offered in every level and the only view of „Irgendwo ein Bambus“; „Mit Zeichen“ is introduced in „Das erste Zeichen“, with the figure `sensorsToSymbol`.*

- **The table of every program, with fixed sensors.** In help stage 1 („Irgendwo ein Bambus“, „Das erste Zeichen“) „Ausführlich“ shows per state the sensors „Auf Bambus“ and „Felsen vorne“: „Regel 1“ „ja | nein | Vorwärts | Folgezustand“, „Regel 2“ „nein | nein | Vorwärts | Folgezustand“, and „Regel 3“ (marked „Wortende“) „egal | ja | keine | Ja/Nein“. This is what the engine does: in a bed the panda faces the rock exactly when the word is over (game semantics, acceptor runs).
- **Fixed rules:** sensors, rows, their values and „Vorwärts“ cannot be changed; only the next state and, at the end of the word, Ja or Nein are chosen. „Kurz“ shows the same rules as before.
- **Two kinds of bamboo** (only in the sandbox at help stage 1): the sensor „Bambus?“ with one row each for „grün“, „golden“ and „keiner“.
- **From help stage 2** („Das letzte Zeichen“) „Ausführlich“ shows the symbol instead of the two sensors and the row „Wortende“ (PD-073). The introduction of „Das letzte Zeichen“ explains the change with both tables side by side. „Mehr Hilfe anzeigen“ keeps the sensors in later stages, as it keeps „Vorwärts“.
- **The introduction of „Irgendwo ein Bambus“** no longer says „a symbol instead of a sensor“: the table is known; new are only the fixed sensors and „Vorwärts“ and the end-of-word rule.

## PD-076 – Three rule views chosen in the level, and „Mit Falle“ / „Ohne Falle“ instead of help stages

*Decided on 2026-12-06 by the project owner after the concept [`acceptor-views.md`](../concepts/acceptor-views.md) and its mock-up („Richtung passt“; answers: „Bambus zuerst“, „Mit Falle / Ohne Falle“, „L34 Zeichen, L36 Kurz“, „Ja, mit "neu" und einer einladenden Grafik“; „Wortende mit Nein starten, dann umsetzen“). Supersedes PD-022, supersedes PD-073 and PD-075 in part, amends PD-012; implemented in ADR-133.*

- **Three views of the same rules,** switched in the level above the table („Regeln anzeigen“): „Mit Sensoren“ (with sensors: „Auf Bambus“ or „Bambus?“ and „Felsen vorne“, the locked „Vorwärts“, as in PD-075), „Mit Zeichen“ (with symbols: one row per symbol, „Vorwärts“ happens by itself) and „Kurz“ (short: one card per state). A view never changes a run, a hash or a result. The rules stand in the same order in every view: bamboo first, then „Lücke“, then the end of the word.
- **Introduced one by one:** „Irgendwo ein Bambus“ (L35) has only „Mit Sensoren“ and no switch; „Das erste Zeichen“ (L34) brings „Mit Zeichen“, „Das letzte Zeichen“ (L36) brings „Kurz“. Off the path (sandbox, own levels) all three are offered.
- **A new view is not chosen by force:** its button carries „neu“ (new), and the panda invites above the table („Neu: „Mit Zeichen“.“) with „Ausprobieren“ (try it) and „Später“ (later). „Später“ ends the invitation; the badge stays until the view is tried. The view last chosen is kept for every acceptor level; it belongs to the profile.
- **Hiding:** „⋯“ next to the switch hides the current view; hidden views come back only in „Einstellungen“ → „Darstellung“ → „Ansichten der Akzeptor-Regeln“ (one checkbox per view, the last one cannot be unchecked). With one view left, the switch disappears.
- **One level rule, „Nein sagen“ (saying No):** „Mit Falle“ (with a trap): a rule is open („– fehlt noch“) until a next state is chosen, the end of the word is open („? noch offen“) until Ja or Nein is chosen; both are run errors and block completion, and a No needs a trap state. „Ohne Falle“ (without a trap): „✕ Nein (sofort)“ (No, at once) is offered below a line under the states, a rule without a next state says „Nein“, and an undecided end of the word starts as „Ende: Nein“.
- **„Nein“ is a trap that is already built in:** with „Nein“ the panda stops at once, in a trap he reads to the end; the answer is the same. In the graph „Nein“ is a small red dot, no circle, with arrows to it. The debugger says „Regel sagt Nein. Das Wort gehört nicht dazu, der Rest wird nicht mehr gelesen.“ The introduction of „Nur Bambus“ (L39) is „Nein statt Falle“ with the same language built both ways.
- **Levels:** L35–L38, L62 and L43 are „Mit Falle“, L39 on „Ohne Falle“. An open end of word in L37, L62, L38 and L43 is now an error, not No; completions are kept. The level editor and the sandbox choose „Nein sagen: Mit Falle | Ohne Falle“ instead of a help stage.
- **„Ja-Zustand“ is a name, not a control:** a state whose end of the word says Ja; it has the double border in the graph and in „Kurz“.
- **Removed:** the four help stages, „Mehr Hilfe anzeigen“, the standard choice „Ausführlich/Kurz“ with „Als Standard verwenden“, the before/after chips of a new help stage, the checkbox „Ja-Zustand“. „Neu in diesem Level“ names a new view or a changed level rule.
- *Amended by PD-079 (2026-12-06):* levels with several next states or jumps are always „Ohne Falle“; the same single definition of the level rule also says whether several next states and jumps are allowed.

## PD-077 – The outfits have no names, only pictures

*Decided on 2026-12-06 by the project owner: „Lang Haar Panda und lange Haare klingen beide doof. Namen sind auch nicht so richtig toll (Kultur/Klischee). Vielleicht einfach gar keine Bezeichner für die Kostüme?“ – then „Du kannst das direkt umsetzen“ to the coding agent's proposal of pictures with descriptions. Amends PD-042.*

- **„Dein Panda“ shows pictures only:** no visible name below an outfit; the chosen one is marked by its frame. The pictures are a little larger (88 px instead of 72 px).
- **Each picture says what it shows,** for screen readers and as a tooltip, in one pattern: „Panda ohne Kostüm“ (without an outfit), „Panda im Ninja-Anzug“, „Panda im Karateanzug“, „Panda mit Blüte im Haar“, „Panda mit Tutu“, „Panda mit Strohhut“, „Panda in Rüstung“, „Panda im Fußballtrikot“, „Panda mit langen Haaren“. A new outfit gets such a description, never a name.
- **No names for the panda:** neither the outfits nor the panda get personal names – names would tie a panda to a gender or a culture. The descriptions name no gender either („mit Blüte im Haar“ instead of „Panda-Mädchen“).

## PD-078 – Two learning paths: „Panda-Programme“ and „Panda-Profi“

*Decided on 2026-12-06 by the project owner after the concept [`two-learning-paths.md`](../concepts/two-learning-paths.md) and its mock-up „Pandomat – Zwei Lernpfade“ (answers: „Vor Kapitel 8“, „Offen, mit Hinweis“; „Es sollte einen klaren Abschluss geben. Nicht direkt weiterspielen in Pfad 2. Ein Hinweis auf den neuen Pfad und dann zurück zur Startseite“; the names „Panda-Programme / Panda-Profi“; „Mach das alles so“ to the recommendations on numbering, „Weiterspielen“, the learning book and the reset). Amends PD-032, PD-058 and PD-065; implemented in ADR-134.*

- **Two paths, cut before chapter 8:** **Pfad 1 „Panda-Programme“** (panda programs) holds chapters 1–7, from „Den Panda kennenlernen“ to „Labyrinthe“ (36 main and 5 „Knobel“ levels); **Pfad 2 „Panda-Profi“** (panda pro) holds chapters 8–10, „Eine Aktion pro Regel“, „Wörter und Sprachen“ and „Bunte Beete“ (17 main and 5 „Knobel“ levels). Level ids, revisions, progress and programs do not change.
- **Both paths are open from the start.** Path 2 carries „Am besten nach Pfad 1“ (best after path 1) until every main level of path 1 is completed.
- **„Lernen“ shows two path cards** above the map, side by side (stacked on phones): „Pfad n“, the name, one sentence, „7 Kapitel · 36 Level · 5 Knobel-Level“, a bar and „{done} von {total} geschafft“; a finished path shows „Geschafft ✓“ in gold. The cards are pressed-state buttons; the map below shows the chosen path, with the heading „Pfad n: ‹Name›“. Without a choice the map shows the path where the panda waits; a choice holds while the app is open.
- **Numbering per path:** chapters and main levels count from 1 in each path. Where it is not obvious, path 2 is named: „Aufgabe · Pfad 2 · Level 3“ on the level page, „Einführung vor Level 3 in Pfad 2“ on an introduction, „Pfad 2 · Kapitel 1: …“ under „Weiterspielen“. Path 1 keeps the short form („Aufgabe · Level 3“).
- **A clear ending:** when a level finishes a path (every main level of it completed), the completion dialog celebrates the path instead of „Weiter mit …“: „Pfad 1 „Panda-Programme“ geschafft“, „Du kannst den Panda programmieren!“, one sentence, the facts „7 Kapitel“, „36 Level“, „„Labyrinth“ gelöst“; while path 2 is not started, a note **„Neu für dich: Pfad 2 „Panda-Profi““** with one sentence and „Du findest ihn unter „Lernen“, wann immer du Lust hast.“ – **no button into path 2**; while „Knobel“ levels are open, „Die Knobel-Level von Pfad 1 bleiben auf der Karte.“; and one way on, **„Zur Startseite“** (to the start page), besides „Hier bleiben“. The end of path 2 („Du bist ein Panda-Profi!“) ends the same way without a note. „Weiter mit …“ never leads from one path into the next.
- **„Weiterspielen“** stays one rule (PD-058): the first open main level of path 1, once path 1 is done the first open main level of path 2 – a learner who tried path 2 early is still led back to path 1. After path 1, before path 2 is started, the start page invites instead: **„Pfad 2 beginnen: „Kehrtwende in Einzelschritten““** with „Pfad 1 geschafft ✓ – Pfad 2 wartet auf dich.“ The card „Lernen“ on the start page lists both paths with their progress; path 2 is „neu“ (new) after path 1 until it is started.
- **„Lernbuch“** is one book in two parts, „Pfad 1: Panda-Programme“ and „Pfad 2: Panda-Profi“, each with its chapters and its own entry numbers.
- **„Lernpfad zurücksetzen“** resets both paths at once, as PD-065 says.
- *Amended by PD-079 (2026-12-06):* a third path, Pfad 3 „Panda-Meister“ (NFAs and ε-NFAs), open from the start with „Am besten nach Pfad 2“; numbering, the clear ending and „Weiterspielen“ work per path as above.
- *Amended by PD-081 (2026-12-06):* a fourth path, Pfad 4 „Panda-Detektiv“ (patterns), open from the start with „Am besten nach Pfad 3“; numbering, the clear ending and „Weiterspielen“ extend to it.

## PD-079 – Several runs: NFAs and ε-NFAs for acceptors in path 3 „Panda-Meister“

*Decided on 2026-12-06 by the project owner after the concept [`nondeterministic-and-epsilon-automata.md`](../concepts/nondeterministic-and-epsilon-automata.md) and its mock-up („wir führen NFA nur für Akzeptoren ein, dann braucht man keine Geister-Pandas oder Gedankenblasen. Man kann aber in mehreren Zuständen gleichzeitig sein.“; „Es sollte irgendwie klar werden, dass ein NFA ein Wort akzeptiert, wenn es mindestens einen Run gibt, der in einem akzeptierenden Zustand endet.“; „Das gleichzeitige Verfolgen von mehren Läufen wird am Anfang sehr verwirrend sein, das müssen wir sauber einführen.“; „ja, ja, 2 Kapitel“; „Sieht alles gut. Setze das so um“). The answers 10.1–10.19 of the concept are the details. Replaces the exclusion of NFAs in PD-012, adds path 3 to PD-078, amends PD-034 (the task type „Lauf finden“, an automaton beside a build task) and PD-076 (the level rule). Implemented in ADR-135.*

- **Acceptors only.** An acceptor may have several rules for one symbol in a state (**„mehrere Folgezustände“**, several next states) and, from chapter 4 on, **jumps** that switch state without reading („Sprung ohne Lesen“, jump without reading). Mealy programs stay deterministic. There are no ghost pandas and no thought bubbles: the automaton is **in several states at once**.
- **Acceptance by runs.** The automaton says Ja if **at least one run** („Lauf“) reads the whole word and ends in a Ja-state; for Nein every run must fail. „Lauf“ keeps its meaning – a deterministic automaton has exactly one run, so no existing text changes; NFA texts say „die Läufe“ (the runs) or „Der Automat liest das Wort“ (the automaton reads the word).
- **Two views of the same simulation.** **„Selbst wählen“** (choose yourself): the panda plays one run, and at every symbol with several next states the learner chooses („Weiter mit A oder mit B?“); the result speaks of this run only („Dieser Lauf …“). **„Alle Läufe“** (all runs): the state line says „Zustände: A, C“, every current state is marked, „Kein Zustand mehr – Nein.“ (no state left – no) ends early, and after Ja **one run to Ja lights up** („Ja – ein Lauf endet im Ja-Zustand C: A → B → C.“). Both views and the **„Lauf-Tabelle“** (table of runs: the runs tried and their count, all runs, the sets as its last row) are always available in NFA levels and in the sandbox; „Alle Läufe“ is the default from level 1.3 on.
- **Level rule.** NFA and ε-NFA levels are always „Ohne Falle“; the DFAs of the conversions keep „Mit Falle“. The sandbox and own levels offer several next states and jumps like the level rule.
- **Table and graph.** Several rows with the same symbol, each with one next state; „Kurz“ groups them („bei Bambus → A und B“). A jump is the symbol „— ohne Lesen“ (without reading), „Sprung → B“ in „Kurz“, and a dashed arrow labelled „—“ in the graph; in the debugger a jump is a second line of the reading step.
- **Path 3 „Panda-Meister“** (panda master), open from the start with „Am besten nach Pfad 2“, alphabet „Lücke, Bambus“, five chapters: 1 „Mehrere Läufe“ (several runs; reading only: choose a run, try every run for Nein, merge the Lauf-Tabelle into sets with a guide, all runs at once; Knobel: 16 runs, 2 states), 2 „Mehrere Folgezustände“ (building NFAs), 3 „Umwandeln“ (converting – the concept's working title „Aus NFA wird DFA“ would put „NFA“ outside „Mehr dazu“; the NFA beside the task, a guide, the empty set as the trap), 4 „Sprünge ohne Lesen“ (ε-NFAs), 5 „Sprünge entfernen“ (removing jumps, with a guide; Knobel: straight to a DFA). 23 levels, 18 of them required. Where single levels differ from the concept's tables (another automaton or language where the planned one would not teach what the level is for), [`src/content/README.md`](../../src/content/README.md) says why.
- **New task type „Lauf finden“** (find a run): for each word of the level, choose a run that ends in a Ja-state. Two new questions for „Was passiert?“: „In welchen Zuständen sind die Läufe …?“ (which states are the runs in) and „Wie viele Läufe gibt es …?“ (how many runs are there).
- **Words:** „mehrere Folgezustände“, „in mehreren Zuständen gleichzeitig“, „Zustände: A, C“, „Kein Zustand mehr – Nein.“, „Zustandsmenge“ (set of states), DFA states named „A+B“, „Sprung ohne Lesen“; „NEA“, „DEA“ and „ε“ only under „Mehr dazu“.
- **A conversion level checks the language and the kind** (a DFA; an NFA without jumps), not the method – no hidden exam test.

## PD-080 – How hard each path is: difficulty on the cards, ages only for adults

*Decided on 2026-12-06 by the project owner („Sollen wir den Pfaden Alters oder Klassenstufen geben? Wenn ein 10 jähriger Pfad 3 probiert, wird ihn das eher frustrieren, auch wenn er Pfad 2 geschafft hätte“; „Super, make it so.“ to the four recommendations). Amends PD-078 and PD-079; no new ADR – a flag per profile as for the guide bar (PD-060).*

- **Difficulty on every path card,** never an age in the app: one to three bamboo stalks and a word – „Einstieg“ (beginner) for path 1, „Fortgeschritten“ (advanced) for path 2, „Meisterklasse“ (master class) for path 3. The words must not repeat a path name: „Profi“ for path 3 would clash with path 2 „Panda-Profi“ (project owner, 2026-12-06: „Panda-Profi ist fortgeschritten, und Panda-Meister ist Profi-Level??“; answer „Meisterklasse“). The stalks are decoration; the word carries the meaning, so colour or pictures are not needed to read it. Ages in the app would shame a child who is „too old“ for path 1 or tempt one who is „too young“ to give up.
- **An honest note on the „Meisterklasse“ card:** „Die Meisterklasse: Das lernen viele erst in der Oberstufe oder im Studium. Wenn es schwer ist, ist das ganz normal.“ It stays visible on phones, where the card hides its other sentence.
- **A notice, not a lock:** opening path 3 before every main level of path 2 is completed shows above the map „Pfad 3 ist die schwerste Strecke“ with „Hier ist ein Automat in mehreren Zuständen gleichzeitig. Das lernen viele erst in der Oberstufe oder im Studium. Am besten schaffst du vorher Pfad 2.“ and two buttons: **„Zu Pfad 2“** shows path 2 (the notice comes again next time), **„Trotzdem anschauen“** hides it for this profile. Both move the focus to the path heading. The map stays usable below the notice. „Lernpfad zurücksetzen“ (PD-065) shows the notice again. Path 2 gets no such notice; „Am besten nach Pfad 1“ is enough there.
- **Ages for adults only,** in the guide for teachers and parents and in the README, as a rough guide: path 1 from about age 9–10, path 2 from about 11–12 (grade 6/7), path 3 from about 14–15 (grade 9/10 to upper secondary school).
- *Amended by PD-081 (2026-12-06):* path 4 „Panda-Detektiv“ is „Meisterklasse“ too, with the same note on its card and the same notice when it is opened before path 3 is done; the notice names the path and the path in front of it. Ages: path 4 like path 3.

## PD-081 – Patterns: regular expressions in path 4 „Panda-Detektiv“

*Decided on 2026-12-06 by the project owner after the concept [`patterns-and-regular-expressions.md`](../concepts/patterns-and-regular-expressions.md) („Eigentlich könnten wir jetzt dann auch noch reguläre Ausdrücke einführen. Wenn man epsilon Automaten kann, wäre das ja noch ne schöne "Anwendung"“; „setze dann die Regulären Ausdrücke um. Reguläre Ausdrücke nicht nur lesen und verstehen, sondern auch schreiben.“). The recommendations of the concept's section 10 are taken as decided; the mock-up step (10.12) was skipped at the owner's request to implement. Amends PD-012, PD-034, PD-078, PD-079 and PD-080; implemented in [ADR-136](../decisions/ADR-136-patterns.md).*

- **Patterns, as the application of jumps.** Acceptors may be described by a **„Muster“** (pattern), a regular expression in the app's own small notation. „Regulärer Ausdruck“ (regular expression) appears only under „Mehr dazu“ (more about it), like „NEA“, „DEA“ and „ε“.
- **Notation.** The symbols as the pictures of the word bar (the bamboo sprite, the gap), and four operators as glyphs with names in words: one after the other (tiles side by side, no glyph), `|` „oder“ (or), `*` „beliebig oft“ (any number of times – also no time at all), brackets „Klammer auf“ / „Klammer zu“. Nothing more: no `+`, `?`, counts, character classes or anchors. A pattern has at most 40 tiles; required levels use at most eight. Screen readers hear a pattern in words („Klammer auf, Bambus, Lücke, Klammer zu, beliebig oft“). In files a pattern is a string of letters (`L` „Lücke“, `B` „Bambus“, `W` white bamboo) and the four operators; the letters are never shown outside „Mehr dazu“.
- **Reading: the pattern is in several places at once.** While the panda reads a bed for a pattern, the tiles the last symbol may have been light up – the set of states of path 3, now on the pattern. One mark per symbol tile, never on operators. Nothing lit after the start of a word means nothing read yet; „Kein Platz mehr im Muster – Nein.“ (no place left in the pattern) ends a word early, as „Kein Zustand mehr – Nein.“ does.
- **Writing is central.** „Muster schreiben“ (write a pattern) is a task type of its own: the learner writes a pattern for a language named in words, with a palette of large buttons („Bambus“, „Lücke“, „oder“, „beliebig oft“, „(“, „)“, „Löschen“) or the keyboard (`B`, `L`, `|`, `*`, `(`, `)`, arrows, Backspace). Errors stand in words below the row while typing („Nach „oder“ fehlt etwas.“), never blocking typing; an incomplete pattern cannot be run, and the reason stands where the run would start.
- **Checking a written pattern: the whole language.** A written pattern passes only if it fits **exactly the language of the level** – every word, not only the listed ones – and the listed words with their Ja/Nein. If it does not, the check shows **the shortest word where they differ**, which the learner can then put on the bed and run. This is new (every other level checks its listed words only) and is not a hidden exam test: the task names the language, and the word that decides is shown. Without it, a pattern that just lists the example words would pass.
- *Amended by PD-084 (2026-12-07):* a conversion – a build level with a given automaton or pattern – checks the whole language too.
- **Path 4 „Panda-Detektiv“** (panda detective), open from the start with „Am besten nach Pfad 3“, difficulty „Meisterklasse“, alphabet „Lücke, Bambus“, three chapters: 1 „Muster lesen“ (reading patterns: „Passt das Wort?“ with the lit tiles, one operator per level, then brackets, and a Knobel level comparing two patterns), 2 „Muster schreiben“ (writing patterns for languages the learners built as automata before), 3 „Aus Mustern werden Automaten“ (patterns become automata: build the acceptor for a pattern shown read-only beside the task, with jumps – a tile is a block, one after the other a jump, „oder“ a new start with two jumps, „beliebig oft“ a **new** start that is also the end with a jump back). A path end closes it as PD-078 describes.
- **„Automat bauen“** (build the automaton) turns a pattern into the automaton of chapter 3 by itself – offered in the sandbox only, never in a level, where it would solve chapter 3.
- **Sandbox and own levels.** The sandbox gets a third kind besides program and acceptor, **„Muster“**. „Level erstellen“ (create level) offers the pattern tasks: „Passt das Wort?“ for a pattern, „Muster schreiben“ (with the reference pattern), and an acceptor built beside a given pattern.
- **The Meisterklasse notice of PD-080** is worded for any „Meisterklasse“ path opened before the path in front of it is done; path 4 gets it like path 3.
- **Stays out:** the way back from any automaton to a pattern (state elimination; at most an informal Knobel level), the pattern as a garden path (syntax diagram; later), patterns for Mealy programs.

## PD-082 – A clearer start into several runs: one word with a guide in „Lauf finden“, four questions in L67

*Decided on 2026-12-07 by the project owner after playing path 3 („Also mir ist L64 unklar. 1. Es ist schwer zu verstehen, wie der Automat funktioniert 2. die Art der Aufgabe ist neu 3. man muss auf einmal im Debugger etwas tun 4. auch noch für verschiedene Welten manuell. 5. ich habe beide Welten gelöst, aber bekomme keinen Winscreen“; „8 Fragen in L67 sind arg viele. Kann man das nicht besser lösen?“; answers „Nur ein Wort“ and „Auf 4 Fragen kürzen“). Amends PD-079.*

- **L64 „Finde einen Lauf zum Ja“** has **one word**, „Bambus, Bambus, Lücke“, and a step-by-step guide („Anleitung: Schritt für Schritt“): press „Einzelschritt“, the debugger asks at the bamboo; why B fits only at the second-to-last symbol; „Weiter mit A“ at the first bamboo and „Weiter mit B“ at the second; „Schritt zurück“ if the run does not end in C. The task says in words what each state does (A reads and waits; with the second rule A guesses „Das ist der vorletzte!“ and goes to B; from B the last symbol leads to C, the Ja-state). Finding the run completes the level. Practice without a guide follows in L65.
- **A found run is kept.** „Lauf zum Ja gefunden“ survives leaving the level and reloading the app (a home-screen app on the iPhone is often reloaded between two words; the owner then solved both words without completing the level). It belongs to the level revision.
- **L67 „In welchen Zuständen?“** asks **four questions** instead of eight: after the first and the second symbol of „Bambus, Lücke, Bambus, Lücke“ and its Ja or Nein, then Ja or Nein for „Lücke, Bambus, Lücke, Lücke“, where C drops out. The word „Bambus, Bambus, Bambus, Bambus“ is gone.
- **A guide that only reads along** (L64 and L66: nothing to build) ends with „Das war die Anleitung. Jetzt bist du dran!“ instead of „Du hast das Programm Schritt für Schritt gebaut“, and offers no „Vorführung“ (demo), which builds programs.

## PD-083 – The state table first, then the conversion: L74 split into two levels

*Amended by PD-095: the columns now list bamboo first.*

*Decided on 2026-12-07 by the project owner after playing path 3 („L74 ist schwer. Wir brauchen viele Zustände. Es ist unklar, wie die Zustände sinnvoll benannt werden sollten. Welche Zustände sollten final sein.“; „Sollen wir einfach mal die vollständige Zustandstabelle ausfüllen? Und im nächsten Schritt dann aus der gegebenen Tabelle einen Automaten konstruieren?“; answer „Zwei Level, Zeilen automatisch“). Amends PD-079; implemented in [ADR-138](../decisions/ADR-138-state-table-task.md).*

- **New task type „Zustandstabelle“** (state table): the learner fills in the sets of states of a given NFA, one row per set. For each row and each symbol, checkboxes with the states and „Kein Zustand“ (no state) say where the runs are after that symbol; „Ja“ or „Nein“ says whether a Ja-state is in the set. The first row is the start set.
- **Rows appear by themselves.** „Prüfen“ (check) marks every answered cell „Stimmt“ (right, then locked) or „Stimmt noch nicht“ (not yet right, with a hint what to look at: „Wohin führen die Regeln von A, B mit Lücke? Nimm alle Ziele zusammen.“). Every right cell that reaches a new set adds its row („Neue Zeile: A+B“). The learner never has to find the sets alone, and never sees how many rows there will be. The table is complete when every row is there and every cell is right; that completes the level. Answers and checks are kept across leaving the level and reloading.
- **New level „Die Zustandstabelle“** in chapter 3 „Umwandeln“ of path 3, right before L74: the table of the NFA for „Das vorletzte Zeichen ist ein Bambus“, with an introduction „Alle Mengen in einer Tabelle“ and the term „Zustandstabelle“ in the glossary. An own word with „Alle Läufe“ stays available to check a row („Zustände: …“).
- **L74 „Aus Zustandsmengen werden Zustände“** builds the DFA from the **finished** table, shown read-only beside the task as the first view of „Gegebener Automat“ (then „Tabelle“ and „Graph“ of the NFA): every row becomes a state with exactly the name of the row, and a state says Ja if a Ja-state is in its row. The guide follows the rows. This answers the owner's three questions – how many states, what they are called, which ones say Ja – before building starts.
- **„Level erstellen“** offers „Zustandstabelle“ for acceptor levels (with the automaton of „Ausprobieren“ or a saved project, always several next states, no example words) and, for a build task with an automaton to convert, „Als Zustandstabelle zeigen“ (show as a state table).
- Path 3 now has 24 levels, 19 of them required; chapter 3 has six levels, one of them a Knobel level.

## PD-084 – Paths 3 and 4 reviewed: a conversion checks the whole language, texts fit the task

*Decided on 2026-12-07 by the coding agent under the project owner's delegation („Wenn du mit der aktuellen Änderung fertig bist, prüfe die Pfade 3 und 4 auf ihre Didaktische Eignung und fixe Probleme an Inhalt, Didaktik und Logik eigenständig. Berichte am Ende über die Änderungen.“). Amends PD-079 and PD-081; implemented in [ADR-139](../decisions/ADR-139-given-language-check.md).*

- **A conversion checks every word.** A build level with an automaton or a pattern beside the task („Gegebener Automat“, „Gegebenes Muster“) asks for an automaton that says the same on every word. It now passes only if it does: like a written pattern (PD-081), the result names the shortest word where the two differ and offers „Dieses Wort ausprobieren“ („Dein Automat sagt Ja zu „Lücke“, der gegebene sagt Nein.“). Before, only the listed words were checked, and an automaton that was wrong on an unlisted word completed the level. PD-081's „every other level checks its listed words only“ no longer holds for conversions.
- **Help, banners and verdicts speak the level's language.** In levels with several runs, a pattern or a state table, „Hilfe“ offers the matching question („Wie verfolge ich die Läufe?“, „Wie lese ich ein Muster?“, „Wie vergleiche ich zwei Muster?“, „Wie finde ich einen Lauf?“, „Wie fülle ich die Zustandstabelle aus?“, „Wie schreibe ich ein Muster?“) instead of explaining sensors and „Stopp“; the rule card of the program help explains several next states and jumps; the start banner, the questions, the comparison and the debugger say „passt“ / „passt nicht“ for patterns („Kein Platz mehr im Muster – Nein.“). The „Was ist neu?“ note of an acceptor level no longer claims „Nein (sofort)“ where a missing rule only ends one run, and pattern levels get none.
- **Content.** Path 3: „Wohin ohne Lesen?“ (L82) asks five questions instead of seven and says that „Start“ drops out after the first symbol; „Läufe treffen sich“ makes „Zustandsmenge“ a main term, not only „Mehr dazu“; „Selbst umwandeln“ (L75) says that there is no finished table this time and lets the hints give the three sets only last; clearer tasks and hints in L65, L67, L68, L69, L73, L79 and L80. Path 4: „Klammern“ (L90) compares „Lücke, (Bambus, Lücke) beliebig oft“ with „Lücke, Bambus, Lücke beliebig oft“ – with the bare patterns the comparison answered itself on the empty word before the learner built anything; „Beliebig oft“ (L89) asks „Lücke, Bambus, Lücke, Bambus“, the word that tells „Lücke, Bambus beliebig oft“ from „(Lücke, Bambus) beliebig oft“; the introductions say when a word fits at the end of the word (the pattern may stop at a lit place, not only at the last one), and that brackets also limit „oder“; „Immer wieder Bambus, Lücke“ comes before „Endet mit Lücke, Bambus“ in „Muster schreiben“ (brackets with „beliebig oft“ first, then „oder“ inside brackets); the introduction to „Vom Muster zum Automaten“ matches the guide of „Oder mit zwei Sprüngen“ (each part's end goes on with what follows the „oder“, so on its own it says Ja; two symbols in a row need no jump) and links the three constructions to path 3; automata „sagen Ja“, patterns „passen“; „Muster im Alltag“ (patterns in everyday life) stands under „Mehr dazu“ in „Muster schreiben“, not in a separate introduction at the end.
- **Deliberately unchanged:** levels with the same title as the level of the same language in an earlier path („Erst Lücken, dann Bambus“, „Endet mit Lücke, Bambus“, „Gerade viele Bambusse“) – the chapter and the pattern make clear what to do, and the same name says that the language is known; the second word of „Läufe treffen sich“ (L66) – one word is enough to see runs meet; extra example words for „Alles zusammen“ (L100) – the conversion check now covers every word.

## PD-085 – „Mitlaufen“: the learner fills in the Lauf-Tabelle column by column

*Decided on 2026-12-08 by the project owner after playing path 3 („Pfad 3 ist immer noch sehr schwer.“; „Die Quiz Level zB L66 fühlen sich falsch an. Eigentlich bräuchte man da Stift und Papier. Können wir da eine Alternative finden?“; „Statt nur A -> B -> B -> A wäre nicht besser | (Start) | (Lücke) | ... | A | B | ... | Das gleiche Layout sollte auch die Eingabemaske für die Tabelle sein.“; „Was könnten wir zusätzlich noch machen, um das verständlicher zu machen. Wir erwarten keine Informatik Grundkenntnisse, die man nicht in dieser App lernt.“; approving the plan with „Ja, und auch mit 5.“). Amends PD-079 and PD-082; implemented in [ADR-140](../decisions/ADR-140-follow-run-task.md). The first of three steps; „Finde alle Läufe“, „Warum?“ questions, the chapter recap and a new first chapter of path 3 follow separately.*

- **New task type „Mitlaufen“** (follow along): the learner fills in the Lauf-Tabelle of a given acceptor for each example word, in the same layout as the debugger's table (PD-086): columns „Start | 1. Bambus | 2. Lücke | … | Am Ende“. The start column is filled in. Only the next column is open; everything before it stays on the screen, so nothing has to be kept in mind but one step – the paper the owner missed.
- **One cell at a time.** The open cell offers the states as check chips, plus „Kein Zustand“ (no state). With one next state per symbol it is one choice („Zustand“), with several it is a set („Zustände“). „Prüfen“ (check) checks the column. A right column is locked and the next one opens. After an empty set nothing is read any more, so the end comes next. „Am Ende“ asks „Sagt der Automat am Ende Ja?“ (Ja or Nein). Then „Weiter mit dem nächsten Wort“. The level is completed when every word is followed to its end. Answers are kept across leaving the level and reloading.
- **The first mistake is named with its rule** (also in the „Zustandstabelle“, PD-083): „B fehlt: A geht mit Bambus nach B.“, „A fehlt: A bleibt mit Bambus in A.“, „B ist zu viel: Keine Regel mit Lücke führt nach B.“, „C ist zu viel: C hat bei Lücke keine Regel.“, „C ist ein Ja-Zustand. Ein Lauf endet dort, also Ja.“, „Hier ist kein Ja-Zustand dabei. Also Nein.“ – instead of only „Stimmt noch nicht“.
- **The graph helps.** „Zeig mir die Pfeile“ (show me the arrows) lights the arrows that leave the last right column with the next symbol. A tap on a state in the graph ticks it in the open cell.
- **Runs to merge.** A level may show the single runs above the learner's row, up to the open column, without the ✓ that would answer the end; the learner merges them in the row „Zustände“ (sets of states, counted once).
- **The debugger follows, but does not tell.** While words are open, the debugger stands at the last right column (the graph shows the states there), and its controls stay hidden: „Der Debugger geht mit …“. An own word and the free debugger come once every word is done. The words show „Mitlaufen“ or „Fertig“, never their verdict.
- **Content.** L66 „Alle Läufe auf einmal“ (rows of runs shown, one word), L67 „In welchen Zuständen?“ (two words, no rows) and L68 „Wie viele Läufe?“ (rows shown, two words) become „Mitlaufen“ levels instead of questions; L66 loses its guide.
- **„Level erstellen“** offers „Mitlaufen“ for acceptor levels with the automaton of „Ausprobieren“ or a saved project. Words of such a level take their verdict from the automaton (shown, not chosen; one button „Wort hinzufügen“). With several runs, „Läufe über der offenen Spalte zeigen“ is offered. A word has at most eight symbols, and a level has at most 48 cells to fill in.

## PD-086 – A Lauf-Tabelle for every acceptor, with „Ganzer Lauf“

*Decided on 2026-12-08 by the project owner together with PD-085 („Vielleicht sollten wir auch den Debugger erweitern. Vielleicht sollte der auch eine Option haben, den ganzen Run in Tabellenform anzuzeigen?“). Amends PD-079; implemented in [ADR-140](../decisions/ADR-140-follow-run-task.md).*

- **Every acceptor has the Lauf-Tabelle** in the debugger, not only those with several runs. With one next state per symbol it has one row and no row „Zustände“: „Ein Lauf · bis Zeichen 2“. The view switch „Selbst wählen“ / „Alle Läufe“ and the choices stay for several runs.
- **„Ganzer Lauf“** (whole run, a check chip in „Alle Läufe“ and for one run) shows every column of the word at once instead of the columns read so far, and marks the current one. A column heading then goes to that step („Zu 2. Lücke springen“), forwards or back. Program levels (pandas in a garden) keep their debugger as it is.

## PD-087 – The state table also for automata with one next state per symbol

*Decided on 2026-12-08 by the project owner with the plan for path 3 („Vielleicht sollten wir die Übergangstabellen ganz zu Anfang von Pfad 3 einführen. Noch bevor wir nicht-determinismus einführen.“; approved with „Ja, und auch mit 5.“). Amends PD-083; implemented in [ADR-141](../decisions/ADR-141-state-table-of-a-dfa.md). Step 2 of three; the levels that use it come with the new first chapter of path 3.*

- **A „Zustandstabelle“ (state table) may belong to an automaton with one next state per symbol.** Then every row is one state: „Jede Zeile ist ein Zustand. Wähle, wohin der Automat von dort mit Lücke und mit Bambus geht.“ A cell is one choice (radio buttons) instead of ticks. The column heads say „Zustand“ and „Ja-Zustand?“, the end asks „Ist gerade ein Ja-Zustand?“. Rows still appear by themselves when a checked cell reaches a new state, and mistakes are named with their rule („ungerade fehlt: gerade geht mit Bambus nach ungerade.“, „gerade ist kein Ja-Zustand. Also Nein.“).
- So the table can be learned before several runs: first for an automaton the learner knows, then for sets of states (L102). The same holds for the read-only table beside a conversion.
- **„Level erstellen“** keeps an acceptor level with one next state per symbol as it is when „Zustandstabelle“ is chosen; only an automaton with several next states or jumps switches to several runs.

## PD-088 – „Finde alle Läufe“: every run of a word, played one by one

*Decided on 2026-12-08 by the project owner with the plan for path 3 („Dann sollte man lernen, wie man verschiedene einzelne Runs (alle) herleitet. Dann, wie man mehrere Runs kombiniert.“; approved with „Ja, und auch mit 5.“). Amends PD-079; implemented in [ADR-142](../decisions/ADR-142-find-all-runs.md). The level that uses it comes after „Finde einen Lauf zum Ja“ with the new first chapter of path 3.*

- **„Lauf finden“ can ask for every run** („Finde alle Läufe“, find all runs): with „Selbst wählen“ the learner plays each run of each word to its end – the runs to Ja, the runs to Nein, and the runs that stop early because a state has no rule. The Lauf-Tabelle lists the runs played, as it does today.
- **The word list counts:** „1 von 3 Läufen gefunden“, then „Alle Läufe gefunden“. A run played twice counts once. A word is done when each of its runs was played; the level is completed when every word is.
- **The words say what the automaton says.** Unlike „Lauf finden“, a word may say Nein: its runs are what counts. Each word has two to six runs, so they can be played by hand.
- **Kept, but not every run:** a word with every run played stays found after leaving the level or reloading; runs played of a word that is not done yet are kept only during the visit.
- **„Level erstellen“** offers „Alle Läufe finden lassen (auch die zum Nein)“ for „Lauf finden“; the words then take their verdict from the automaton.

## PD-089 – „Warum Ja oder Nein?“: say why an automaton with several runs decides

*Decided on 2026-12-08 by the project owner („Was könnten wir zusätzlich noch machen, um das verständlicher zu machen. Wir erwarten keine Informatik Grundkenntnisse, die man nicht in dieser App lernt.“; the concrete design approved with „Ja, passt so“). Amends PD-079; implemented in [ADR-143](../decisions/ADR-143-why-question.md).*

- **A new question of „Was passiert?“** for automata with several runs: „Warum sagt der Automat bei „…“ Ja oder Nein?“ (why does the automaton say yes or no to …?). It has four fixed answers, each with its verdict first:
  - „Ja: Mindestens ein Lauf endet in einem Ja-Zustand.“ (yes: at least one run ends in a yes state)
  - „Ja: Jeder Lauf endet in einem Ja-Zustand.“ (yes: every run …)
  - „Nein: Ein Lauf endet nicht in einem Ja-Zustand.“ (no: one run does not …)
  - „Nein: Kein Lauf endet in einem Ja-Zustand.“ (no: no run …)
- **Only the rule is right:** „Mindestens ein Lauf“ for a Ja-word, „Kein Lauf“ for a Nein-word. The app computes it like every other answer. The verdict is part of the answer, so the question gives nothing away and can stand in for a plain Ja/Nein question.
- **The wrong ideas must be wrong:** the word has two runs or more, and a Ja-word also has a run that does not end in a Ja-state. Otherwise the question has no answer, and the level editor says so. At most as many runs as the Lauf-Tabelle lists (16).
- **Not in pattern levels:** they show a pattern, not the automaton whose runs the question is about.
- The help names the given and the right answer as for every question. Levels that use it come with the new content of path 3.

## PD-090 – „Das kannst du jetzt“: a short recap at the end of a chapter

*Decided on 2026-12-08 by the project owner with PD-089 (approved with „Ja, passt so“).*

- **What a chapter taught,** in two short sentences and a small example („Beispiel: …“), under the heading „Das kannst du jetzt“ (what you can do now).
- **Where:** in „Super, geschafft!“ of the chapter's last main level, below the title – also when that level finishes the path. Puzzle levels never show it.
- **In the Lernbuch** it stands under its chapter once every main level of the chapter is completed.
- **First for path 3:** each of its five chapters has a recap; new chapters of path 3 get theirs with their content. Other paths may follow; a chapter without one shows nothing.
- Sentences have at most 20 words, as in all content.

## PD-091 – Path 3 starts with the state table and gets gentler steps

*Decided on 2026-12-08 by the project owner (plan approved with „Ja“), step 3 of the plan of PD-085 to PD-090. Content only; the tools are PD-087 to PD-090.*

- **A new first chapter „Die Zustandstabelle“** (the state table), before any guessing, with the even/odd automaton („gerade“ / „ungerade“, even / odd): first „Mitlaufen“ (follow along, L103), then its state table with one row per state (L104). Its guide does the first row with the learner and leaves the second („Erst vormachen, dann loslassen“, show first, then let go). The optional puzzle builds an automaton from a given state table (L105). The introduction „Drei Tabellen“ (three tables) tells the rule table, the Lauf-Tabelle and the state table apart.
- **„Mehrere Läufe“** gains „Finde alle Läufe“ (L106) right after „Finde einen Lauf zum Ja“; „Gibt es einen Lauf zum Ja?“ (L65) asks „Warum?“ for two of its three words (revision 2). After „In welchen Zuständen?“ a small state table with two rows, one per set of states, comes first (L107; *changed by PD-093:* it now uses the automaton of the chapter, with a guide for the first row); the big one, „Die Zustandstabelle“ (L102), moves from „Umwandeln“ right after it, so the chapter ends with the table.
- **„Mehrere Folgezustände“** starts with „Eine Regel fehlt“ (one rule is missing, L108): a given automaton lacks one rule for Bambus, and the learner adds it with „+ Regel“.
- **A story „Warum raten?“** (why guess?) runs through the introductions: guessing gives three states instead of four in „Das vorletzte Zeichen“, and the next chapter shows that it always works without guessing.
- **Game pieces as words only:** the introductions compare the states of a run to „Spielsteine“ (game pieces) on the graph. A run is the way of one stone; stones on the same state are one stone („8 Läufe, aber nur zwei Steine“). The app draws no stones, and „Lauf“ keeps its meaning.
- Path 3 now has six chapters and 30 levels (24 main levels); the chapter recaps (PD-090) follow the new chapters.

## PD-092 – Gentler jump chapters in path 3, and the Lauf-Tabelle button in the control row

*Decided on 2026-12-08 by the project owner (plan approved with „Ja, beides“: the jump chapters and the button). Continues PD-091 with the same tools; no new task type.*

- **„Sprünge ohne Lesen“ starts with following a jump** before building one: „Mitlaufen mit Sprung“ (L109) follows the automaton of „Erst Lücken, dann Bambus“. Its start column is „A, B“, and after every Lücke the runs are in A and B again. L78 then builds this automaton with its guide. The introduction of the jump moves to L109 and adds two things: „Mit den Spielsteinen: Ein Sprung stellt sofort einen Stein dazu, ohne ein Zeichen zu lesen.“ (a jump adds a game piece at once), and „Wozu Sprünge?“ (what are jumps for?): jumps glue known automata together, path 4 builds automata from patterns this way, and every jump can be removed again – like guessing, jumps make building easier, not more powerful.
- **„Wo springt der Lauf?“** (where does the run jump?, L110), before „Erst das eine, dann das andere“: „Finde alle Läufe“ on the finished automaton for that language. A run may take the jump at every place where it is in „gerade“, or never; „Bambus, Bambus“ and „Lücke, Bambus“ have three runs each. This shows what the story of L80 („Der Sprung probiert jede Stelle“) only said.
- **„Wohin ohne Lesen?“ (L82) becomes „Mitlaufen“** instead of a „Was passiert?“ quiz (revision 3), on the automaton of „Erst das eine, dann das andere“: there the jump comes back after reading („gerade“ jumps to „nur Bambus“ again), while in „Entweder – oder“ only the start jumps, which the given start column already shows. A „Mitlaufen“ level has no questions, so the „Warum?“ question of the plan is not part of it.
- **„Regeln wandern“** (rules move, L111) between „Ohne Sprünge“ and „Entweder – oder ohne Sprünge“: the automaton without jumps is almost done, Start already has the rule of „nur Bambus“, and the learner adds the two rules of „gerade“. It has a guide on request after the tutorial of L83. **L84 gets shorter** (revision 2): the parts are given as in „Entweder – oder“, and the learner gives Start the rules of both jump targets and its Ja; its guide shrinks from 16 to 5 steps.
- **„Sprünge in der Tabelle“** (jumps in the table, L112), a main level before the puzzle „Direkt zu einer Regel je Zeichen“: the state table of „Entweder – oder“ with five rows. The first row is the start with every state its jumps reach; after every symbol the targets of the jumps are added. The puzzle then builds one state per row. In levels with jumps the help „Wie laufe ich mit?“ and „Wie fülle ich die Zustandstabelle aus?“ adds „Folge am Anfang und nach jedem Zeichen allen Sprüngen ohne Lesen.“ (follow all jumps at the start and after every symbol).
- The recap of „Sprünge entfernen“ now says: a state that jumps gets the rules of its target, and the state table adds the targets of the jumps after every symbol. L112 is the last main level of path 3, so „Du bist ein Panda-Meister!“ follows it.
- **The „Lauf-Tabelle“ button sits in the debugger's control row** when the acceptor has one next state per symbol: there is no view switch then, and the button no longer takes a row of its own in the dock. On narrow screens it stands next to „Mehr“. With several runs it stays next to „Selbst wählen“ / „Alle Läufe“.
- Path 3 now has six chapters and 34 levels (28 main levels); all paths: 112 levels in 19 chapters.

## PD-093 – One automaton for the chapter „Mehrere Läufe“

*Decided on 2026-12-08 by the project owner after playing path 3 („Wir hatten ja bis dahin immer den gleichen Automat, das ist verwirrend“; „Können wir einfach den gleichen Automaten behalten?“). Content only.*

- **Every level of „Mehrere Läufe“ uses the automaton for „Das vorletzte Zeichen ist ein Bambus“** (A, B and the Ja-state C), except the optional puzzle L68. Before, „Alle Läufe auf einmal“ (L66) and „Mengen in der Tabelle“ (L107) used a smaller automaton for „Mindestens ein Bambus“ (A and B), so the automaton changed back and forth from level to level, and a learner looked for C where there was none.
- **L66** (revision 3) shows the three runs of „Lücke, Bambus, Bambus“. None of them stops, so the first set level only merges: „A“, „A“, „A, B“, „A, B, C“. That a state without a rule drops out comes in L67, as before. The introduction no longer says that runs meet: with this automaton two runs are never in the same state at once. Pieces that meet stay in the introduction as a rule and in the puzzle L68.
- **L107** (revision 2) is the state table of the same automaton with four rows. A tutorial guide does the first row with the learner and leaves the others, as in L104 („Erst vormachen, dann loslassen“). **L102** (revision 2) is the same table without a guide, as the last main level of the chapter.

## PD-094 – Each conversion first derives its table in a level of its own

*Decided on 2026-12-08 by the project owner after playing path 3 („In Pfad 3 Aufgabe 16 braucht man wieder Papier und Bleistift, lass uns erst die Tabelle herleiten (neue Aufgabe) und dann benutzen wir diese Tabelle – mit explizitem Hinweis, dass wir die Tabelle vorher selbst hergeleitet hatten“; for L75 and L76: „beide“). Content only.*

- **„Erst die Tabelle“** (first the table, L113) before „Selbst umwandeln“ (L75): the state table of the guessing automaton for „Das Wort endet mit Lücke, Bambus“, three rows, with a guide on request (after the tutorial of L74).
- **„Kein Zustand in der Tabelle“** (L114) before „Die leere Menge“ (L76): the table of „Das Wort beginnt und endet mit Bambus“, where the row „Kein Zustand“ appears. The introduction of the empty set moves to L114; it also says that this row becomes a trap later.
- **L75 and L76** (revision 2) show the guessing automaton and its finished table beside the task (`givenTable`, as in L74). The task says so: „Die Tabelle hast du im letzten Level selbst hergeleitet.“ Their hints and the guide of L75 read the rows of the table instead of working out the sets.
- **The optional puzzle L77** („Acht Zustände“) stays without a table.
- **The card „Neu: Mit Falle / Ohne Falle“ skips state tables:** a table of sets needs „Ohne Falle“ for its guessing automaton, but the learner fills in sets and builds no rule, so L113, L75, L114 and L76 do not announce the level rule again and again.
- Path 3 now has six chapters and 36 levels (30 main levels); all paths: 114 levels in 19 chapters.

## PD-095 – State tables list bamboo first, like the rule table

*Decided on 2026-12-08 by the project owner („In Pfad 3 Aufgabe 15, ist in der Tabelle zuerst Lücke, dann Bambus aber in der Tabelle ist die Reihenfolge andersrum, das verwirrt“; of the two ways offered: „Empfehlung ist gut“). Amends PD-083.*

- **Every state table has the columns „Mit Bambus | Mit Lücke“**, in the input of „Zustandstabelle“ and in the finished table beside a conversion. The rule table keeps bamboo first, as sketched by the owner in PD-075, so the table beside L74 and the learner's rules read alike.
- **Rows follow the columns:** a new set appears in the order bamboo, then gap.
- **Texts follow the order:** the intro of the table, the guides of L104, L107, L74 and L75, hints and the short retellings name bamboo before gap.
- Saved cells of a table whose rows moved are not shown again (new revisions of L102, L107 and L112).

## PD-096 – „Entweder – oder“ allows only jumps

*Decided on 2026-12-08 by the project owner („Können wir die Bambus -> x und Lücke -> x Regeln sperren und nur Sprünge zulassen? Zustand hinzufügen sollte auch gesperrt sein.“). Architecture: ADR-146.*

- **A level can allow only jumps.** Locks get the kind „Sprünge“ (jumps): adding, deleting and retargeting jumps. Reading rules, new states and Ja/Nein stay locked.
- **L79 „Entweder – oder“ and L80 „Erst das eine, dann das andere“** use it: the learner only adds jumps, so the two given automata cannot be bypassed with reading rules. The task says „Du darfst nur Sprünge ergänzen.“
- **„Level erstellen“** offers „Sprünge“ among the allowed changes of acceptor levels with jumps.

## PD-097 – „Lauf finden“: runs are written into a table, not played in the debugger

*Decided on 2026-12-08 by the project owner („Ich denke es wäre besser, wenn wir irgendwie kompakt Tabellen ausfüllen würden, statt Debuggerläufe zu bewerten.“, „Könne wir die Debuggerlevel ähnlich wie Mitlaufen umbauen?“; go after testing: „Setze die geplanten Änderungen um.“). Amends PD-079 and PD-088. Architecture: ADR-147.*

- **A run is a row of the Lauf-Tabelle.** The card „Lauf eintragen“ (write down a run) shows the columns of the debugger's Lauf-Tabelle. The open row grows one step at a time: the learner picks where the run goes next – „Liest Bambus, weiter mit:“ a state, „Springt ohne Lesen nach:“ a state (levels with jumps), „Hört auf“, or at the end of the word „Lauf endet hier“ – and „Prüfen“ writes the step.
- **Every state is offered**, so the rule has to be read off the automaton. A step the automaton cannot take is named and not written („A geht mit Bambus nicht nach C.“, „C hat keine Regel für Lücke.“, „A kann noch springen. Der Lauf hört hier nicht auf.“). „Schritt zurück“ takes the last step back.
- **„Finde einen Lauf zum Ja“** needs one row that ends in a Ja-state; a row to Nein or one that stops says so and asks for „Schritt zurück“. **„Finde alle Läufe“** needs every run of the word once: „Nächster Lauf“ adds a row, a row written twice is named, and the count „1 von 3 Läufen“ stays.
- **The debugger is not judged.** It is hidden until the level is done, as in „Mitlaufen“; then it is free to replay the runs („Selbst wählen“).
- **L64, L106 and L110** are rewritten for the table (new revisions). L110 „Wo springt der Lauf?“ uses the automaton of „Erst Lücken, dann Bambus“ (words „Lücke, Bambus“ and „Lücke, Lücke, Bambus“) and a new lesson „Der Sprung ist eine Wahl“ (owner: „Der Text in „Jede Stelle ein Lauf“ ist komplett wirr. Auch der Automat zu „Wo springt der Lauf“ ist wirr“).
- **„Start“ goes on after a choice.** With „Selbst wählen“ a playing run pauses at a choice; once the learner chose, it plays on by itself instead of waiting for „Fortsetzen“ (continue). „Pause“, „Einzelschritt“ and „Schritt zurück“ end the playing, so a run stepped by hand still waits.
- **„Lauf-Tabelle“ in the control row for every acceptor.** The button sits next to the other debugger buttons also with several runs (amends PD-092); the row of „Selbst wählen | Alle Läufe“ keeps only the view switch.

## PD-098 – A jump table before removing jumps, and the start as a jump target

*Decided on 2026-12-08 by the project owner after testing path 3 („„Den Sprung weglassen“ ist ebenso wirr“, „Bei „Ohne Sprünge“ sollten wir ggf. auch erstmal eine Tabelle herleiten, sonst ist das viel auf einmal“; go: „Setze die geplanten Änderungen um.“). Architecture: ADR-148.*

- **„Wohin ohne Lesen?“ (L82, revision 4)** follows the automaton of „Immer wieder von vorn“, which the learner has just built (*amended by PD-099:* that puzzle is optional, so the task names the language instead): A reads bamboo to B, B reads a gap to C, and C jumps back to A. Words „Bambus, Lücke, Bambus, Lücke“ (Ja) and „Bambus, Lücke, Lücke“ (Nein). Its introduction „Zurück zum Start“ (back to the start) replaces „Nach jedem Zeichen springen“.
- **New level „Die Sprungtabelle“ (the jump table, L115)** right before „Ohne Sprünge“: the automaton of „Erst Lücken, dann Bambus“ as a table with one fixed row per state and the columns „Ohne Lesen erreichbar | Mit Bambus | Mit Lücke | Am Ende“. A: „A, B | B | A | Ja“; B: „B | B | Kein Zustand | Ja“. The symbol columns hold where the rules of the reachable states lead, without the jumps after reading, so each row is a state of the automaton without jumps. A guide does row A with the learner; the introduction is „Was ein Zustand ohne Lesen erreicht“.
- **„Ohne Sprünge“ (L83)** shows that jump table beside the task first (the automaton stays one click away), and its task says „Die Tabelle hast du im letzten Level selbst hergeleitet.“ The guide reads the rows of the table; the step for bamboo says „Mit Sprung liest erst B den Bambus. Jetzt liest A ihn selbst.“ Its introduction „Den Sprung weglassen“ is shorter and in plain words: a jump is a shortcut without reading; the run „Lücke, Bambus“ with the jump and without it; and the rule „Springt A nach B, bekommt A die Regeln von B“ with Ja. The words and the revision stay: what the learner builds is unchanged.
- **„Level erstellen“** offers the jump table for a „Zustandstabelle“ with jumps and for a given automaton with jumps beside the task.
- Path 3 now has six chapters and 37 levels (31 main levels); all paths: 115 levels in 19 chapters.

## PD-099 – Path 3 review: no main level builds on a puzzle, and each table has its own name

*Decided on 2026-12-09 by the project owner („Prüfe Pfad 3 nochmal. Insbesondere auf Inkonsistenzen und Dopplungen durch die letzten Änderungen. […] Fixe die Findings selbstständig“; revisions only where the task changes). Content only; no level changes its task, so all revisions stay.*

- **A main level never builds on a puzzle by its name.** A puzzle (Knobel) may be skipped. „Wohin ohne Lesen?“ (L82) no longer says „Das ist ein Automat für „Immer wieder von vorn““ but names the language: „lauter Stücke „Bambus, Lücke““. Path 4 points to „Wohin ohne Lesen?“ instead of „Immer wieder von vorn“ (L97 introduction, L99 task). A golden test guards this for every main level.
- **Two tables, two names.** „Sprünge in der Tabelle“ (L112) is renamed **„Zustandstabelle mit Sprüngen“**, its introduction „Mengen mit Sprüngen“, so it is not mixed up with „Die Sprungtabelle“ (L115). A new section „Anders als die Sprungtabelle“ says why the two differ: the jump table has one row per state and ignores jumps after reading; the state table has one row per set and adds them after every symbol.
- **Terms where they are first used.** „Lauf-Tabelle“ is a new term at „Mitlaufen“ (L103), where the table first appears, not at L65. „Selbst wählen“ is a new term at „Gibt es einen Lauf zum Ja?“ (L65), where the learner first plays runs in the debugger; since PD-097, L64 writes its run into the card. The glossary entry „Lauf-Tabelle“ covers one run and several runs.
- **Recap of „Sprünge entfernen“** names the jump table: „Die Sprungtabelle zeigt, was jeder Zustand ohne Lesen erreicht. Jede Zeile wird ein Zustand ohne Sprung.“; the example is the rule „Springt A nach B, bekommt A die Regeln von B. Ist B ein Ja-Zustand, wird auch A einer.“
- **„Hintereinander ohne Sprünge“ (L85)** gets the introduction „Die Sprungtabelle im Kopf“ (the jump table in your head) instead of repeating that a state can become a Ja-state, which L83 and L84 already teach. It asks which states „gerade“ reaches without reading.
- **Smaller fixes:** a hint of „Ohne Sprünge“ (L83) said „A ist schon einer“, but the learner builds A from scratch; the puzzle „Direkt zu einer Regel je Zeichen“ (L86) names sets like the rows of the table („Start+nur Bambus+gerade“); L102 is renamed „Die Tabelle allein“ (the table on your own), because „Die Zustandstabelle“ is already the first chapter and an introduction, and its story no longer promises an automaton that only comes two chapters later; the introduction of L69 is „Raten spart Zustände“, because „Warum raten?“ already heads a section of L103.
- **Kept on purpose:** L107 and L102 stay the same table, guided and alone (PD-093); L111 and L84 stay two steps on the same automaton (PD-092).

## PD-100 – More puzzles in paths 1 to 3: a creative idea, a small automaton

*Decided on 2026-12-09 by the project owner („Prüfe, ob wir noch zusätzliche (Knobel-) Level in Pfad 1 und 2 und 3 einbauen können. Dabei soll es vor allem um kreative Rätsellösungen gehen ohne riesige Automaten bauen zu müssen. […] Es sollen keine neuen Konzepte eingeführt werden. Insbesondere machen wir mit dem Bonsai schieben in Pfad 1 noch zu wenig. […] Bestehende Level sollen in diesem Schritt nicht angefasst werden.“). All new levels are optional, and there are as many as there are ideas that really work. Then, the same day: „Das Tester Feedback zu den Bunten Beeten war sehr positiv. Da auch auf jeden Fall mehr von.“*

- **Thirteen optional puzzle levels** („Knobel“), each right after the main level it builds on. No existing level changes; no new concept, term or introduction. Each reference has at most five states.

| Level | After | Idea | Reference |
|---|---|---|---|
| L116 „Bonsais einparken“ (Parking the bonsais) | L14, chapter 1 | Direct control: push two bonsais onto two bamboos. The right one first goes down, then reaches its bamboo only through the doors across the edge. The shortest way takes 26 actions; the budget is 30. | 26 actions |
| L117 „Unter welchem Bonsai?“ (Under which bonsai?) | L22, chapter 5 | A bamboo hides under one of several bonsais. Push a bonsai one square to stand where it stood and look; then walk round it as in „Um den Felsen herum“. Pushing on piles the bonsais up. | 2 states; „Bonsai vorne“, „Auf Bambus“ |
| L118 „Die falsche Lücke“ (The wrong gap) | L09, chapter 5 | As in „Durch die Lücke“, but bonsais stand in the rock row, with a rock behind each. A bonsai is no rock, so „Felsen links“ says „nein“ there: turn, look with „Bonsai vorne“, and turn back. | 2 states; „Felsen links“, „Felsen vorne“, „Bonsai vorne“ |
| L119 „Bonsai-Weltreise“ (Bonsai round the world) | L27, chapter 6 | Push the bonsai once round the corridor, back onto its bamboo. At the end the panda stands behind the bonsai and cannot feel that bamboo: it plants a marker and steps over the bonsai's bamboo before it watches for the marker. | 2 states; „Auf Bambus“ |
| L120 „Hin und her mit zwei Zuständen“ (Back and forth with two states) | L52, chapter 8 | L52's task and worlds with `maxStates: 2`. The rocks around tell the second state whether it has just turned (free corridor on the left) or arrived (wall on the left). | 2 states; „Felsen vorne“, „Felsen links“; one action per rule |
| L121 „Keine einsame Lücke“ (No lonely gap) | L41, chapter 9 | Ja unless „Bambus, Lücke, Bambus“ occurs. After a second gap everything starts again. | 3 states, „Ohne Falle“ |
| L125 „Die goldene Spur“ (The golden trail) | L42, chapter 10 | A program: follow a trail of golden bamboo and harvest it; green bamboo lies beside the trail. The panda feels only its own square, so it tries straight on, left and right, and steps back after each miss. | 3 states; „Bambus?“ |
| L126 „Immer im Kreis“ (Round and round) | L44, chapter 10 | Green, golden, gap and round again; a bed may start and stop anywhere in the circle. One state per last symbol, each with one rule. | 4 states |
| L122 „Goldene Punkte“ (Golden points) | L46, chapter 10 | Green bamboo scores one point, golden two; Ja in the three times table. A golden bamboo goes two states on. | 3 states |
| L127 „Gold zwischen Grün“ (Gold between green) | L122, chapter 10 | Every golden bamboo stands right between two green ones. The state „after golden“ says Nein until green comes. | 3 states |
| L128 „Der Farbrahmen“ (The color frame) | L127, chapter 10 | The first and the last bamboo have the same color; gaps don't count. The automaton remembers the first color and the last one. | 5 states |
| L123 „Vorn und hinten abschneiden“ (Cut off front and back) | L79, chapter 15 | The chain for „Bambus, Lücke, Bambus“ is given; only jumps may be added so that pieces of it without gaps are accepted. Three jumps suffice, since a run may jump twice in a row. | 4 states, 3 jumps |
| L124 „Es darf etwas fehlen“ (Something may be missing) | L80, chapter 15 | „Bambus, Lücke, Bambus, Lücke“ with symbols left out anywhere: a jump beside each reading rule. Together with L123: where the jumps lead decides what may be missing. | 5 states, 4 jumps |

- *Amended by PD-101 (2026-12-09):* L125 is „Die Bambusspur“, a green trail in chapter 7 „Labyrinthe“ right after L29; „Bunte Beete“ keeps four of the puzzles, and path 1 gets five.
- **Most puzzles go to „Bunte Beete“:** testers liked the colored beds best, so chapter 10 gets five, among them the only program puzzle with colors (after L42). The acceptor puzzles come after „Nach Golden kein Grün“ (L44), the first level „Ohne Falle“ with three symbols, so the level rule never changes at a puzzle.
- **Path 4 gets none:** the request names paths 1 to 3.
- **Difficulty:** the direct-control puzzle is 0, as every direct-control level of the learning path; the others are 3 or 4, except „Die goldene Spur“ (L125) with 5, like „Keine gleichen Nachbarn“ (L45) and „Zweimal gerade“ (L46) in the same chapter.
- **Kept on purpose:** a bamboo under a bonsai stays visible in the garden, as in „Der versteckte Bambus“ (L20). The program still has to find it in every test garden. The worlds of L120 are those of L52, so that only the state limit is new.
- **Tested:** `tests/golden/puzzle-levels.test.ts` replays the first idea a learner would try and shows that it fails: pushing on (L117), the program of „Durch die Lücke“ (L118), stopping on a bamboo (L119), the three states of L52 (L120), one point per bamboo (L122), the jumps of the other jump puzzle (L123, L124), „Auf Bambus“ instead of „Bambus?“ (L125), the automaton of „Keine gleichen Nachbarn“ (L126), every state a Ja-state (L127). A search shows that L116 has no solution without crossing the edge.

## PD-101 – „Die goldene Spur“ becomes „Die Bambusspur“ in „Labyrinthe“

*Decided on 2026-12-09 by the project owner after solving it („Goldene Spur ist tatsächlich nicht einfach. Aber nicht, wegen dem grünen oder goldenen Bambus. Das sorgt eigentlich nur für wiederholte Regeln, weil grüner Bambus genauso behandelt werden muss wie Lücken. Schwierig ist den Automaten so zu bauen, dass er auch hält. Einfach zurückgehen löst das nämlich nicht. Kannst du diese Aufgabe so aufbauen, dass sie nur mit grünem Bambus auskommt (dann kommt sie in ein anderes Kapitel)“). Amends PD-100.*

- **Only green bamboo.** The trail is green; nothing else grows in the garden. „Auf Bambus“ is enough, and every state has two rules instead of three. The criteria are: halted, and no bamboo left.
- **The puzzle that stays:** the panda harvests the trail behind itself. Going back after a miss feels the same as being lost, so going back and the next probe belong in one rule. Each probe – straight on, left, right – is a state, and after a miss on the right the trail has ended. The reference has three states, one sensor and six rules; the hints say this in three steps.
- **Chapter 7 „Labyrinthe“, right after „An der Wand entlang“ (L29):** the same task – follow a winding way and stop at its end – but without walls. Difficulty 5, like the other levels of the chapter. Path 1 has 46 levels (10 puzzles), path 2 28 (11 puzzles).
- **Same id, new revision:** `L125-die-goldene-spur` stays, as ids do when a title changes (L42 „Nur die goldenen“); the task changes, so the revision is 2. The new title is „Die Bambusspur“ (the bamboo trail).
- **Three worlds:** the trail bends both ways, and one world leads across the edge. It never touches itself, so any order of probes works. `tests/golden/puzzle-levels.test.ts` checks both orders, and shows that probing only straight on or to one side fails.

## PD-102 – A chapter „Rechnen mit Bambus“ and nineteen more puzzles in paths 1 to 3

*Decided on 2026-12-09 by the project owner. They added ideas of their own („Wie wäre es denn eine Reihe von 2 Bonsais drei Felder nach vorne zu schieben? […] Oder einen Bonsai zu schieben, bis er auf dem ersten Bambus in der Reihe steht. […] wir schieben den Bonsai an einen Stein.“) and asked for copying tasks („Z.B in Reihe 1 liegen linksbündig n Bambus, lege in Reihe 2 2n, 3n+1 oder n/2 Bambus?“) and ideas for paths 2 and 3. They chose the hint for „Genau in der Mitte“ („Bei #9 sollte der erste Tipp sein, dass am Ende die Bambusse im Garten nicht geprüft werden.“). Then they accepted the whole pitch of ideas #1 to #21: „Alles super, Go“.*

- **22 new levels.** 19 are optional puzzles („Knobel“), which introduce no new concept and need at most five states. Three are main levels: two open the new chapter, and „Bunte Beete“ gets one more program level. No existing level changes.
- **New chapter „Rechnen mit Bambus“ (Calculating with bamboo)** in path 1, between „Zählen und merken“ and „Labyrinthe“. The panda cannot count, so the bamboo counts for it: the panda harvests the top row bamboo by bamboo and plants the right amount below for each one. The lower row starts at a rock, so the panda finds its beginning. The chapter also takes three puzzles that were pitched for „Zählen und merken“, which would otherwise have become too full.
- **New success criterion „Kein Bambus auf Feld“** (no bamboo on square, ADR-149). Without it, planting everywhere would pass every copying task. Seven levels use it.

| Level | Where | Idea | Reference |
|---|---|---|---|
| L129 „Punktlandung“ (Pinpoint landing) | after L08, „Bonsai im Kübel“ | Push the bonsai onto the first bamboo. The panda pushes until it stands on the bamboo itself, then walks round and pushes the bonsai one square back. In one test garden the bonsai starts on its bamboo. | 1 state, „Auf Bambus“, 2 rules |
| L130 „Bonsai an den Felsen“ (Bonsai to the rock) | after L24, „Wege finden“ | Push the bonsai right up to a rock it hides. The panda walks past the bonsai to the rock, plants a marker one step back, returns behind the bonsai and pushes until it stands on the marker. | 3 states, 7 rules |
| L131 „Bonsai-Kolonne“ (Bonsai convoy) | end of „Zählen und merken“ | Push every bonsai of a row three squares on. Pushing the back one first runs into the next, so the panda walks to the rock first and works from the front. Idea #5.1, three bonsais, is a test garden here and not a level of its own. | 2 states, 6 rules |
| L132 „Schnitzeljagd“ (Treasure trail) | end of „Zählen und merken“ | A rock on the left or right says where to turn at the next bamboo. When the panda reaches the bamboo, the sign is behind it, so a state must remember the direction. | 3 states, 8 rules |
| L134 „Bambus kopieren“ (Copying bamboo) | main level, opens „Rechnen mit Bambus“ | Plant the same row of bamboo two rows further down. | 1 state, 4 rules |
| L135 „Alle eins weiter“ (Everyone move up one) | „Rechnen mit Bambus“ | Move every bamboo one square forward. „Harvest, forward, plant“ fails at the first neighbour. A state remembers „Bambus in der Pfote“ (bamboo in the paw). | 2 states, 8 rules |
| L136 „Der Bonsai zählt mit“ (The bonsai keeps count) | „Rechnen mit Bambus“ | For every bamboo harvested, push the bonsai behind one square back. The bonsai is the counter. | 2 states, 5 rules |
| L137 „Zusammenrücken“ (Closing up) | main level, „Rechnen mit Bambus“ | Plant as many bamboos below as grow on top, without gaps, from the rock on. | 2 states, 6 rules |
| L138 „Doppelt so viele“ (Twice as many) | „Rechnen mit Bambus“ | 2n below. Below, the panda lands among its own bamboos and walks to the first gap. | 3 states, 7 rules |
| L139 „Halb so viele“ (Half as many) | „Rechnen mit Bambus“ | n/2 below, rounded down. A state remembers „Einen habe ich schon“. | 3 states, 8 rules |
| L140 „Dreimal plus eins“ (Three times plus one) | „Rechnen mit Bambus“ | 3n + 1 below. A start state plants the extra one; one test garden has no bamboo on top. | 4 states, 8 rules |
| L133 „Genau in der Mitte“ (Right in the middle) | end of „Labyrinthe“ | Stop halfway between two bamboos. The panda walks back and forth and plants a marker at each end, so the free stretch shrinks. Difficulty 5. | 4 states, „Auf Bambus“, 8 rules |
| L141 „Gleich viele Wechsel“ (As many changes) | end of „Wörter und Sprachen“ | As many changes from bamboo to gap as back. It looks like counting, but the changes take turns: first and last symbol are the same. | 5 states, 10 rules |
| L142 „Gold nach oben, Grün nach unten“ (Gold goes up, green goes down) | main level after L42, „Bunte Beete“ | Copying in colour: plant above each golden bamboo and below each green one. | 1 state, 6 rules |
| L143 „Die Waage“ (The scales) | end of „Bunte Beete“ | Green weighs left, gold right; Ja if the scales never tip by more than one and end level. Three positions, so three states. | 3 states, 7 rules, „Ohne Falle“ |
| L144 „Punkte auszahlen“ (Paying out points) | end of „Bunte Beete“ | Green is one point, gold two: plant one bamboo per point. The panda replaces a golden bamboo by a green one, which is still worth a point. | 2 states, 7 rules |
| L145 „Goldsuche im Labyrinth“ (Gold hunt in the maze) | end of „Bunte Beete“ | Harvest all gold in a maze and stop on the start. A green marker at the start, the right paw on the wall. | 3 states, 7 rules |
| L146 „Gold im bunten Labyrinth“ (Gold in the colourful maze) | end of „Bunte Beete“ | The same with green bamboo in the maze; the bonsai behind the start is the marker. | 2 states, 7 rules |
| L147 „Läufe wie Kaninchen“ (Runs like rabbits) | end of „Mehrere Läufe“ | „Was passiert?“: how many runs for 1, 2, 3, 4 and 6 bamboos? 2, 3, 5, 8, 21: each is the sum of the two before. | computed answers |
| L150 „Ja und Nein tauschen?“ (Swap Yes and No?) | after L73, „Umwandeln“ | „Gleich oder verschieden?“: both swap Ja and Nein. Ben's automaton with one rule per symbol becomes the opposite; Mia's guessing one says Ja to every word. | stored word „Bambus, Lücke“ |
| L148 „Eine Sorte fehlt“ (One kind is missing) | end of „Sprünge ohne Lesen“ | Ja if gap, green or golden is missing. With jumps the automaton guesses which one. | 4 states, 3 jumps, 6 rules |
| L149 „Was kann noch fehlen?“ (What can still be missing?) | end of „Sprünge entfernen“ | The state table of that guessing automaton: eight rows, one of them „Kein Zustand“. These are the eight states needed without guessing. | computed table |

- **The first hint of „Genau in der Mitte“** is the owner's: „Am Ende wird nicht geprüft, wo Bambus steht. Pflanzen darfst du, so viel du willst.“
- **„Ja und Nein tauschen?“ follows L73, not L74.** „Aus Mengen werden Zustände“ (L74) is a building tutorial, and its next level must be the one with help on request (ADR-041). L150 also reuses the two automata of L73, and the level rule stays „Ohne Falle“ there.
- **No puzzle names another puzzle**, since puzzles may be skipped (PD-099): „Was kann noch fehlen?“ describes its automaton instead of naming „Eine Sorte fehlt“.
- **„Gold nach oben, Grün nach unten“ does not check the middle row.** A test world has at most 20 criteria, and the task does not touch that row anyway.
- **Path sizes:** path 1 has 8 chapters and 58 levels (38 main levels, 20 puzzles), path 2 34 (18, 16), path 3 43 (31, 12); path 4 is unchanged.
- **Tested:** `tests/golden/puzzle-levels.test.ts` shows that the first idea fails. That is pushing on (L129, L130, L131), always turning the same way (L132), counting steps (L133), „harvest, forward, plant“ (L135) and one bamboo per bamboo (L138–L140). So are one point per bamboo (L144), the right paw without a marker (L145), a green marker among green bamboo (L146), the last symbol alone (L141) and „Zweimal gerade“ for the scales (L143). Removing any jump fails in L148. It also checks the run counts of L147 and the eight rows of L149. Planting everywhere does not pass L134.

## Non-goals for version 1

No cloud synchronization, no multi-user account (local profiles without login per PD-014 are not accounts), no role management, no hidden exam tests, no automatic solvability search for custom levels, no bounded world edges.

## Acceptance

Details and concrete cases: [`../testing/acceptance-matrix.md`](../testing/acceptance-matrix.md) and `fixtures/golden/`. Architecture rationale: ADR-005 and ADR-016 to ADR-018 for PD-001 to PD-004; ADR-019 to ADR-028 for the technical implementation of PD-005 to PD-010; later PDs name their ADRs.
