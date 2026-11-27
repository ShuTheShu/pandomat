# Complete product specification – Panda Garden v1

**Status: Normative.** Scope: the first complete feature set (web/PWA and Android emulator). In case of conflict, [`accepted-product-decisions.md`](accepted-product-decisions.md), [`game-semantics.md`](game-semantics.md), and [`diagnostics-and-run-status.md`](diagnostics-and-run-status.md) take precedence over this document and over older illustrations or sample texts.

## A. Goal, target groups, and product scope

Panda Garden is an independently developed, offline-capable learning platform in German for computer science lessons from grade 7 on. The application lets learners develop and understand **deterministic Mealy automata** by controlling a character in a grid garden through Boolean sensor conditions. Users can design their own worlds/levels, run programs, and debug them traceably. Operation should be understandable for learners and practical for teachers in class.

The app offers two equal paths of use: (1) **learning mode** with existing levels, learning progress, and several required test worlds; (2) **sandbox** with a freely editable world and an own automaton. The **level editor** is a separate third working mode for *all* users, without login or roles. No online accounts, telemetry, cloud sync, or advertising.

## B. Strictly limited release 1 scope

In terms of game mechanics, there are **exactly**: panda, cherry blossom, rock, bonsai in a pot, ground. No gates, pressure plates, portals, ice, real inventories, additional sensors, actions, further kinds of automata (the acceptor of PD-012 is a restricted automaton of the same engine), or Blockly/Python programming editors. Visual decorations such as cherry tree, stone lantern, pond, wooden bridge, or flower hedge are **not game mechanics** and must not block any grid cell. A target cell may occur as an invisible task condition with coordinates, but not as a new interactive object type.

**Actions (exactly five):** `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom`.

**Sensors (exactly six):** `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom`, and `blossomKind` („Bambus?“ (Bamboo?), PD-012). A state selects at most five of them, because `onBlossom` and `blossomKind` are never selected together (PD-033). The name `potFront` used in older material denotes the same bonsai sensor and may at most be treated as an explicitly versioned import alias; it is not an additional ability.

The formal rules are in [`game-semantics.md`](game-semantics.md). In short: unlimited placing of blossoms without inventory, at most one blossom per cell, blossoms can overlap with panda and bonsai, bonsai pushable, rocks not; torus edges.

## C. Playing field and world editor

- Grid at least 3 × 3; integer positions and four facing directions, coordinates `(0,0)` top left.
- In v1, walking and looking follow only the `torus` topology, including pushing a bonsai across edges.
- World editor: new world, choose size, grid on/off, set/turn panda, place blossom/rock/bonsai, remove, multiple placement, drag/pan/zoom, undo/redo, reset, validation of all occupancy rules.
- Decorations lie on separate layers, must not change game logic, and stay performant in large worlds.
- When switching from the world definition to the simulation, a snapshot is taken; no object of the editable source world is changed live.

## D. Mealy programming model

A program has finitely many named normal states, exactly one start state, and one predefined terminal stop state. **Every normal state has its own selection of 0–5 active sensors.** Every transition comprises a condition over these sensors with the values `true`, `false`, `any` (for `blossomKind`: `none`, `pink`, `white`, `any`), a **sequence of 0–20 actions** executed as one step (PD-011), and a next state. A program level may allow only one action per rule (`maxActionsPerRule`); longer rules then have to be split into chains of states. Unselected sensors do not influence transitions.

- Per state/input situation, at most one transition may match; `any` overlap is a validation error.
- Missing transitions remain allowed in the editor, but stop execution with a clear diagnostic when they occur.
- In a state without active sensors, at most one unconditional rule is consistent.
- One logical simulation step: read sensors → determine transition → apply all actions atomically → update next state → write snapshot to the history.
- Error in any partial action: complete rollback of the step, `error` as result status; no partially changed world state.
- Clearly distinguish `haltedNormally` (stop reached), `paused`, `stoppedByUser`, `error`, `stepLimitExceeded`, and `running`.
- Step limit configurable per test world in a level, in the sandbox through the settings (PD-005); no unbounded synchronous run-to-completion on the UI thread.

## E. Program editors

**Graph editor (React Flow):** create and edit states and transitions by mouse click, touch, or keyboard; move nodes, mark start/stop, self-loops, edit conditions and the actions, visualize selection states/errors, pan/zoom, undo/redo. The stop state has no outgoing transitions.

**Transition table:** presents the same automaton as a structured, accessible, editable table. Per-state activation of sensors, conditions per transition, the action sequence per transition (one select field per action plus an empty one that adds the next), next state. Editor and table are **two views of the same serializable domain model**, not file converters between each other. Warnings and errors are consistent in both places.

On smartphones, the table is **primary**, the graph an alternative. No separate Blockly editor in v1, even if a historical motif image shows such blocks.

## F. Simulation and debugger

Start, pause/resume, stop, reset, single step forward/backward, speed control, and optionally breakpoints only after the basic execution is stable. The debugger shows the active state and transition, activated sensors with their truth values, executed actions, coordinates, orientation, step counter, and precise domain error messages. The history stores complete reproducible states and can jump back to previous snapshots. Document the size/limit of the history.

The simulation runs on immutable snapshots of world and automaton; program changes invalidate or end active runs instead of silently adjusting them retroactively. Rendering/animations come afterward and never change the core state. Complete execution must be possible headless.

## G. Task/level editor

**Level = metadata + main world + success criteria + 0..N additional test worlds + step limit + optional hints.** Every test world is visible, can be run on its own, and is fully debuggable; all use the **same** automaton but start on separate snapshots. All required worlds must end successfully and **regularly in the stop state**. Hidden exam tests are explicitly not a release 1 feature.

Level editor for **everyone**, as a separate mode: edit world, metadata, goals, test worlds, preview, validation, duplicating, file import/export. Built-in levels cannot be edited directly; they can be copied as a new custom level. Custom levels without a reference solution: `Lösbarkeit nicht bestätigt` (solvability not confirmed).

**Built-in levels**: at least six, each with a machine-readable reference Mealy automaton matching the level revision. The reference automaton must pass all required test worlds with the **real core engine in CI**, otherwise it is a release blocker. The reference automaton may be hidden from the learning view and kept only in developer fixtures. v1 does not need a general solver.

## H. Local data and exchange

IndexedDB: project library, custom levels, level revisions, work state, and progress. Progress key at least `(levelId, levelRevision)` with `notStarted/inProgress/completed`; only passing all required worlds leads to `completed`. Old revisions keep their completion; new ones do not get it automatically. File import/export: `.pgworld.json`, `.pglevel.json`, `.pgproject.json`, `.pgpack.json`, and a comprehensive local backup with progress. Import is schema-validated, must not execute any code, and never overwrites silently.

After the initial installation/first complete load, the application runs offline. Users are warned about the risk of browser data deletion/uninstallation without a backup. A local auto-save, a recovery strategy, and migration paths are to be provided.

## I. Platforms and UX

Shared React/TypeScript code base, PixiJS 2D grid, React Flow, Vite/PWA, Capacitor for Android. Desktop: world/automaton/debugger visible side by side. Tablet: adapted two-column or switchable views. Smartphone: world, table, graph, debugger as clearly reachable work areas; table first. Large touch targets, no hover requirement, visible focus states, keyboard navigation, reduced motion, screen reader labels, and warnings that do not depend on color. 20×20 cells must be accessible through zoom/pan plus an overview; small sprites must not be squeezed until unreadable.

Android v1: the **emulator** is the binding test target; no real store publication or signing keys in Git. Document the build and installation process. Check PWA offline behavior and Android pause/resume.

## J. Graphics rules

Soft flat cartoon (about 80%) + warm storybook influence (about 20%). Original assets, consistent panda proportions facing north/east/south/west (south with visible eyes), gentle, comprehensible animations. **A blossom keeps the same board size in every place and in every animation phase**; a collect effect may come from position/opacity, not shrinking. On a small tile: blossom clearly smaller than the panda; a rock clearly within one tile; bonsai a separate pot object. With blossom + panda or blossom + bonsai, the blossom stays visible in an understandable overlap or with a separate indicator at unchanged size. No covering of bonuses/figures that suggests a completely wrong occupancy. Reference images are not to scale for the game.

## K. Learning progress and help

Interactive introduction from moving manually to the first sensor-transition automaton. No overwhelming first start with all features. In task mode, local progress display, repeatable levels, optional graded hints. No mandatory scores, leaderboards, or artificial gamification rewards.

## L. Test strategy and acceptance

Complete test acceptance: [`docs/testing/acceptance-matrix.md`](../testing/acceptance-matrix.md), [`docs/specification/acceptance-criteria.md`](acceptance-criteria.md). Core engine at least 90% statement/branch coverage; golden tests including torus sensors, bonsai + blossom, atomic rollbacks; several test worlds and reference automaton CI; browser E2E + visual regression, Android emulator tests for editor, execution, persistence. Tests must not fake a function that is only mocked.

## M. Versioning, security, licenses

Semantically versioned JSON schemas and migration checks. Define and test JSON import limits (size, depth, number of nodes/transitions/worlds). No execution of foreign code from level files. Security and recovery documentation. Check third-party licenses for npm and Android including notice files and version them in Git. **Our own project has no license decided yet**; do not create a root `LICENSE`. Do not use any third-party Kara or KaraWeb files.

## N. Explicit non-goals for v1

No multi-user function, cloud, exam secrecy, editor for other kinds of automata, inventory, commercial business model, in-app purchases, real-time multiplayer, import of old Kara files, store release keys, native iOS app, or background sync.
