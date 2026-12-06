# Pandomat architecture

This folder describes how Pandomat is built: which parts exist, how data flows between them and
why the code is shaped the way it is. It documents the code as it is, with links to the source files
and to the decisions in [`docs/decisions/`](../decisions/README.md) (ADRs).

Pandomat is an offline-first progressive web app (PWA) that teaches children deterministic Mealy
automata and, later on the learning path, finite acceptors. A panda walks on a small toroidal garden
grid. The learner programs it with states and rules ("Zustände" and "Regeln"); the same engine runs
the program step by step in the debugger and headless in the level checker.

The user interface is German; code identifiers and this documentation are English.

## System context

There is no backend. A static web host delivers the build once; after that the app runs entirely in
the browser and keeps all data on the device.

```mermaid
flowchart LR
  learner(["Learner (child)"])
  teacher(["Teacher or parent<br/>(same app, no role)"])
  host["Static web host<br/>(serves dist/ once)"]
  subgraph device["Browser on the learner's device"]
    sw["Service worker<br/>(precached app shell)"]
    app["Pandomat app<br/>(React, PixiJS, React Flow)"]
    idb[("IndexedDB<br/>one database per profile")]
    ls[("localStorage<br/>profile list, flags")]
  end
  files[/"Exchange files<br/>.pmlevel.json, .pmpack.json,<br/>.pmproject.json, .pmworld.json,<br/>.pmbackup.json"/]

  learner --> app
  teacher --> app
  host -->|"first visit, updates"| sw
  sw --> app
  app <--> idb
  app <--> ls
  app -->|"export (download)"| files
  files -->|"import (file chooser)"| app
```

- **Learners** solve levels on the learning path, experiment in the sandbox and keep their own
  projects. Several learners can share one device through local profiles (no accounts, PD-014,
  [ADR-042](../decisions/ADR-042-local-profiles.md)).
- **Teachers and parents** use the same app. Everyone can create levels and level packs
  ("Level erstellen"); there are no roles or logins ([ADR-016](../decisions/ADR-016-level-editor-access.md)).
- **Files** are the only way data leaves the device: levels, packs, projects, worlds and full backups
  are exported as canonical JSON and imported through a validation chain
  ([persistence.md](persistence.md)).
- **Network** is used only to load the app and its updates. The Content Security Policy allows no
  other origin ([build-and-delivery.md](build-and-delivery.md)).
- **Android** (Capacitor) shares the web code base and is planned for milestone M8
  ([ADR-001](../decisions/ADR-001-shared-web-android.md)); the Capacitor packages are declared in
  `package.json`, but no native adapter exists yet.

## Quality goals

| Goal | What it means here | Main mechanisms |
|---|---|---|
| Correct, deterministic semantics | The same program on the same world always gives the same steps, results and diagnostics, in the debugger, in the level checker and in CI. | Pure `core`/`simulation` without clock, randomness or DOM ([modules.md](modules.md)); atomic steps; golden fixtures checked by TypeScript and by an independent Python reference ([simulation.md](simulation.md)). |
| No lost work | Children close tabs, tablets run out of battery, browsers evict data. | Autosave with debounce and flush on hide, versions, quarantine instead of deletion, backups, read-only mode for newer databases ([persistence.md](persistence.md)). |
| No blank screen | A programming error must not take the learner's work or the whole app with it. | Error boundary around every page and the app, start-up failure screen, backup export from the rescue screen ([state-and-ui.md](state-and-ui.md#error-boundary), [ADR-093](../decisions/ADR-093-error-boundary-and-start-failure-screen.md)). |
| Works offline | The app is used in classrooms with poor networks. | Precached app shell and lazily loaded workspaces, no external runtime resources ([build-and-delivery.md](build-and-delivery.md)). |
| Child-friendly and accessible | Learners from about 10 years, keyboard, touch and screen readers. | German and English i18n layer, table editor first on phones, text alternative for the world, axe checks in E2E, reduced motion ([state-and-ui.md](state-and-ui.md), [rendering.md](rendering.md)). |
| Privacy | No personal data leaves the device. | No backend, no analytics, local profiles without passwords. |
| Secure input handling | Imported files are untrusted. | Size and depth limits before parsing, standalone schema validators (no `eval`), ids that never name `Object.prototype` members, CSP without `unsafe-eval` ([persistence.md](persistence.md)). |
| Changeable | New levels, lessons and help texts without code changes; engine changes without UI changes. | Content as data ([content.md](content.md)), enforced module boundaries, one shared automaton model for table and graph. |

## Documents

| Document | Content |
|---|---|
| [modules.md](modules.md) | Layers, allowed import directions and how they are enforced; what each module owns. |
| [domain-model.md](domain-model.md) | World, automaton, level, test worlds, acceptor specification, project, progress, backup, pack; ids, revisions and hashes. |
| [simulation.md](simulation.md) | One atomic step, run status model, history with checkpoints, level checker, acceptor runs, direct control. |
| [state-and-ui.md](state-and-ui.md) | Zustand stores and their owners, hooks, shared editor model, debugger, hash navigation, learning flow. |
| [persistence.md](persistence.md) | IndexedDB layout, autosave, start-up, validation and quarantine, import/export/backup, profiles, migrations. |
| [rendering.md](rendering.md) | PixiJS world renderer, layout and animation, world editor, React Flow graph and automatic layout. |
| [build-and-delivery.md](build-and-delivery.md) | Build pipeline, CSP, service worker updates, CI jobs, test pyramid, licence checks. |
| [content.md](content.md) | Levels, learning path, lessons, glossary and retold tasks as data; how to add a level. |

## Reading order

New contributors read this page, then [modules.md](modules.md) and [domain-model.md](domain-model.md).
The normative rules of the game live in the specification, not here:
[`game-semantics.md`](../specification/game-semantics.md),
[`level-and-project-model.md`](../specification/level-and-project-model.md) and
[`diagnostics-and-run-status.md`](../specification/diagnostics-and-run-status.md). If this folder and the
specification disagree, the specification wins and this folder needs a fix.

## Glossary

Domain terms (Mealy automaton, acceptor, level rule, test world, bed and so on) are defined in
[`docs/development/glossary.md`](../development/glossary.md). The most frequent mapping between the
German UI and code identifiers:

| UI (German) | Gloss | Code |
|---|---|---|
| „Zustand“ | state | `AutomatonState` |
| „Regel“ | rule | `Transition` |
| „Aktionsfolge“ | action sequence of a rule | `Transition.actions` |
| „Eine Aktion pro Regel“ | one action per rule (level rule) | `Level.maxActionsPerRule`, `ProgramRules` |
| „Sensoren in diesem Level“ | sensors a level offers (level rule) | `Level.allowedSensors`, `ProgramRules.sensors` |
| „Stopp“ | stop | `STOP_STATE_ID` (`'STOP'`) |
| „Testgarten“ | test world | `TestCase` |
| „Beet“ | bed (generated world of a word) | `wordWorld(word)` |
| „Nein sagen: Mit Falle / Ohne Falle“ | level rule (with / without a trap) | `AcceptorTrap`, stored as `AcceptorStage` |
| „Anleitung“ | step-by-step guide | `LevelGuide` |
| „Einführung“ | introduction page | `Lesson` |
| „Hilfe“ | help panel | `HelpTopic` |
