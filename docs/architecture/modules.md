# Modules and boundaries

The app is a single pnpm package. Its source is split into eleven modules under `src/`, each a
directory with a fixed set of allowed imports
([ADR-019](../decisions/ADR-019-project-structure-and-module-boundaries.md)). This page shows the
allowed directions, how they are enforced and what each module owns.

## Why boundaries

- **Determinism and headless use.** The rules of the game must give the same result in the
  debugger, in the level checker and in CI. Keeping `core` and `simulation` free of React, PixiJS,
  storage, the clock and randomness makes that a property of the code rather than a convention
  ([ADR-002](../decisions/ADR-002-framework-independent-core.md),
  [ADR-007](../decisions/ADR-007-atomic-steps.md)).
- **The UI is never the source of truth.** Components render state and call store actions. They
  cannot open IndexedDB, read files or create Pixi objects directly.
- **Replaceable edges.** Storage (`persistence`), platform APIs (`platform`) and rendering
  (`render`) sit behind small interfaces, so the planned Capacitor build can swap adapters without
  touching the engine or the UI.
- **Lazy loading.** PixiJS and React Flow are only pulled in by the workspaces that need them
  (`React.lazy` in [`src/ui/App.tsx`](../../src/ui/App.tsx) and
  [`src/ui/program/ProgramPane.tsx`](../../src/ui/program/ProgramPane.tsx)).

## Allowed import directions

Solid arrows allow full imports, dotted arrows allow `import type` only. `app` may import every
module (only two of its edges are drawn).

```mermaid
flowchart TD
  app["app<br/>entry and composition"]
  ui["ui<br/>React components"]
  state["state<br/>Zustand stores, use cases"]
  render["render<br/>PixiJS renderer"]
  persistence["persistence<br/>IndexedDB, import/export"]
  platform["platform<br/>browser adapters"]
  i18n["i18n<br/>German and English texts"]
  content["content<br/>built-in levels, path, lessons"]
  simulation["simulation<br/>runs, history, checker"]
  core["core<br/>domain model and rules"]
  assets["assets<br/>SVG sprites"]

  app --> ui
  app --> state
  ui --> state
  ui --> render
  ui --> i18n
  ui --> core
  state --> simulation
  state --> persistence
  state --> platform
  state --> i18n
  state --> content
  state --> core
  render --> assets
  render -.->|types| core
  persistence --> core
  persistence -.->|types| simulation
  simulation --> core
  platform -.->|types| core
  i18n -.->|types| core
  content -.->|types| core
```

Allowed third-party packages per module (from `RULES` in
[`tests/architecture/module-boundaries.ts`](../../tests/architecture/module-boundaries.ts)):

| Module | Packages |
|---|---|
| `core`, `simulation`, `i18n`, `content`, `assets` | none |
| `persistence` | `ajv`, `idb` |
| `platform` | `@capacitor/*` |
| `state` | `zustand` |
| `render` | `pixi.js` |
| `ui` | `react`, `react-dom`, `@xyflow/react` |
| `app` | `react`, `react-dom`, `virtual:pwa-register` (provided by `vite-plugin-pwa`) |

Two consequences are worth knowing:

- `ui` reaches persistence and platform only through `state`. For example, file import and export go
  through [`src/state/files.ts`](../../src/state/files.ts), and `ui` re-uses run types through
  re-exports in [`src/state/simulation.ts`](../../src/state/simulation.ts).
- `state` is not React-free: [`src/state/hooks.ts`](../../src/state/hooks.ts) binds the stores to
  React with Zustand's `useStore`. Every store itself is created with `zustand/vanilla` and can be
  used and tested without React.

## How the rules are enforced

Three independent checks, from earliest feedback to authoritative:

| Check | File | What it does |
|---|---|---|
| Compiler | [`tsconfig.core.json`](../../tsconfig.core.json) | Compiles `core` and `simulation` with `lib: ["ES2023"]` and `types: []`, so DOM and Node APIs do not type-check there. |
| Linter | [`eslint.config.js`](../../eslint.config.js) | `no-restricted-imports` per module; in `core`/`simulation` also bans `Math.random`, `Date.now`, `window`, `document`, `localStorage` and `crypto`. Bans enums and default exports in `src`. |
| Architecture test | [`tests/architecture/module-boundaries.test.ts`](../../tests/architecture/module-boundaries.test.ts) | Parses every file with the TypeScript compiler API, collects static, re-export, type-only and dynamic imports, and checks each against `RULES`. Also fails if `src` contains a directory that is not a listed module. This is the authoritative check. |

[`tests/architecture/no-jsx-literals.test.ts`](../../tests/architecture/no-jsx-literals.test.ts)
adds a related rule: no visible text literals in JSX, all user-facing text goes through `i18n`
([ADR-023](../decisions/ADR-023-lightweight-i18n.md)).

## What each module owns

### `core` – domain model and rules

Pure functions over immutable data. No imports outside `core`.

| File | Owns |
|---|---|
| [`types.ts`](../../src/core/types.ts) | World, panda, automaton, transition, level, test case, success criteria, acceptor spec (see [domain-model.md](domain-model.md)). |
| [`world.ts`](../../src/core/world.ts) | Torus wrap, neighbours, turning, `validateWorld`. |
| [`sensors.ts`](../../src/core/sensors.ts) | `readSensor`, `readSensors`, sensor domains, the exclusive pair `onBlossom`/`blossomKind` (`exclusiveSensorOf`, `hasExclusiveSensors`). |
| [`actions.ts`](../../src/core/actions.ts) | `applyAction`, atomic `applyActions` (a rule's action sequence) with rollback. |
| [`automaton.ts`](../../src/core/automaton.ts) | Rule matching, overlap, two-phase `validateAutomaton(automaton, context, rules)`, `ProgramRules`, `openCasesOf`. |
| [`acceptor.ts`](../../src/core/acceptor.ts) | `acceptorRules(trap, nondeterminism?)` and `rulesOf(context)` with `trapOfStage` / `stageOfTrap` (ADR-133, ADR-135), beds (`wordWorld`), end-of-word verdicts. |
| [`level.ts`](../../src/core/level.ts) | `validateLevel` (including the task-type fields), `levelRequirements`, `evaluateCriterion`, `testCasesOf`, `acceptorContextOf`, `programRulesOf`. |
| [`locks.ts`](../../src/core/locks.ts) | Changes against a start program by kind, lock checks, „geändert“ targets (ADR-096). |
| [`acceptor-equivalence.ts`](../../src/core/acceptor-equivalence.ts) | Do two acceptors agree on every word? Shortest distinguishing word (ADR-099); pairs of sets for nondeterministic acceptors (ADR-135). |
| [`nfa.ts`](../../src/core/nfa.ts) | Several runs (PD-079, ADR-135): jump closure, one step from a set of states to the next (`readSymbol`), `setsOf`, `statesAfter`, `nfaVerdict`, the run to Ja (`acceptingRun`), the runs of the Lauf-Tabelle (`runsOf`) and the choices of „Selbst wählen“ (`choicesAt`). |
| [`run-entry.ts`](../../src/core/run-entry.ts) | „Lauf finden“ as a table (PD-097, ADR-147): a run as a row of tokens (`rowAnswer`, `rowPosition`), the mistake of a step (`choiceMistake`), the keys of `runsOf` (`runKeysOf`), when a word is done (`wordRuns`, `findRunDone`) and the answers after a step, a step back or a new row. |
| [`state-table.ts`](../../src/core/state-table.ts) | „Zustandstabelle“ (PD-083, ADR-138): the reachable sets breadth first (`stateTable`), the expected answers and the rows shown (`tableAnswers`, `tableProgress`); the „Sprungtabelle“ (PD-098, ADR-148): one row per state (`jumpTable`, `jumpTableProgress`, `jumpCellMistakes`); `taskTable` and `taskTableProgress` for either form. |
| [`follow-run.ts`](../../src/core/follow-run.ts) | „Mitlaufen“ (PD-085, ADR-140): the columns of a word's Lauf-Tabelle (`followColumns`), the open column (`followProgress`, `followOpenCell`), the first mistake of a cell or end with its rule (`setMistakes`, `endMistake`) and the hint arrows (`followHintIds`). |
| [`pattern.ts`](../../src/core/pattern.ts) | Patterns (PD-081, ADR-136): tokens and stored letters, the parser with errors at a token, the position automaton (one state per tile, the lit tiles) and the block automaton (glued with jumps), `isPositionAutomatonOf`. |
| [`answers.ts`](../../src/core/answers.ts) | Shared answer forms of predict questions (ADR-098). |
| [`automaton-commands.ts`](../../src/core/automaton-commands.ts), [`world-commands.ts`](../../src/core/world-commands.ts), [`level-commands.ts`](../../src/core/level-commands.ts) | Editor commands `(document, args) => result` used by all editors ([ADR-022](../decisions/ADR-022-editor-undo-and-layout.md)). |
| [`rule-cases.ts`](../../src/core/rule-cases.ts) | One rule per case of a state's sensors in panda programs: fill open cases, split on a new sensor, merge after removing one, „egal“ and swapped answers ([ADR-112](../decisions/ADR-112-complete-rule-sets.md)). |
| [`diagnostics.ts`](../../src/core/diagnostics.ts) | Diagnostic codes, severity, targets. |
| [`limits.ts`](../../src/core/limits.ts) | All size and import limits (PD-007), id pattern, `STOP_STATE_ID`. |
| [`canonical.ts`](../../src/core/canonical.ts) | Canonical JSON and canonical forms ([ADR-020](../decisions/ADR-020-canonical-serialization-and-hashes.md)). |
| [`guide.ts`](../../src/core/guide.ts), [`help.ts`](../../src/core/help.ts), [`lesson.ts`](../../src/core/lesson.ts) | Guide steps and their checks, help topics, lesson shapes and task checks. |

### `simulation` – running programs

Imports only `core`; same purity rules. [`step.ts`](../../src/simulation/step.ts) (one atomic step),
[`run.ts`](../../src/simulation/run.ts) (interactive run and status model),
[`history.ts`](../../src/simulation/history.ts) (checkpoints and replay),
[`headless.ts`](../../src/simulation/headless.ts) (run to completion),
[`acceptor-run.ts`](../../src/simulation/acceptor-run.ts) (end of word),
[`level-checker.ts`](../../src/simulation/level-checker.ts),
[`prediction.ts`](../../src/simulation/prediction.ts) (computed answers of predict questions),
[`distinguish.ts`](../../src/simulation/distinguish.ts) (checks of distinguish levels),
[`trail.ts`](../../src/simulation/trail.ts) (paw trail). The clock that drives a running simulation
lives in `state`. Details: [simulation.md](simulation.md).

### `persistence` – data at rest and in files

[`database.ts`](../../src/persistence/database.ts) (IndexedDB repository),
[`import.ts`](../../src/persistence/import.ts) (validation chain),
[`export.ts`](../../src/persistence/export.ts) (canonical files, file names),
[`documents.ts`](../../src/persistence/documents.ts) (file and storage document types),
[`migrations.ts`](../../src/persistence/migrations.ts),
[`hash.ts`](../../src/persistence/hash.ts) (SHA-256 content hashes via Web Crypto) and the generated
`generated/validators.js` (Ajv standalone, built from `fixtures/schemas`, not committed). Details:
[persistence.md](persistence.md).

### `platform` – browser adapters

Thin wrappers around browser APIs that the Android build will replace or extend:
[`files.ts`](../../src/platform/files.ts) (download), [`storage.ts`](../../src/platform/storage.ts)
(persistent storage, hide/close events), [`profiles.ts`](../../src/platform/profiles.ts) (profile
list in localStorage, one database per profile),
[`preferences.ts`](../../src/platform/preferences.ts) (flags in localStorage),
[`ids.ts`](../../src/platform/ids.ts) (UUIDs also outside secure contexts). Capacitor adapters
(Filesystem, Share, App lifecycle, back button) are **planned** for M8 and do not exist yet.

### `i18n` – texts

[`index.ts`](../../src/i18n/index.ts) with typed keys derived from
[`locales/de.json`](../../src/i18n/locales/de.json), `t()`, plurals and diagnostic texts. German is
the source locale ([ADR-013](../decisions/ADR-013-german-i18n.md), ADR-023);
[`locales/en.json`](../../src/i18n/locales/en.json) has the same keys and is loaded only when the app
starts in English. `activateLocale` switches messages and `Intl` rules once at start-up;
`resolveLocale` picks the start language ([ADR-128](../decisions/ADR-128-english-locale-and-content-overlays.md), PD-066).

### `content` – shipped learning content

JSON data with thin typed loaders: built-in levels, learning path, lessons, glossary, retold tasks.
Read-only at run time. The loaders apply the translation overlays of the active locale
([`localize.ts`](../../src/content/localize.ts), [`overlays.ts`](../../src/content/overlays.ts),
ADR-128). Details: [content.md](content.md#translations).

### `state` – application state and use cases

Zustand stores, autosave wiring, bootstrap, navigation, undo/redo, the simulation clock and the use
cases that combine modules (import plan, backup, level reset). Details:
[state-and-ui.md](state-and-ui.md).

### `render` – PixiJS world renderer

[`world-renderer.ts`](../../src/render/world-renderer.ts) draws worlds and animates step frames;
[`layout.ts`](../../src/render/layout.ts) computes sprite placements as pure functions;
[`garden.ts`](../../src/render/garden.ts) dresses placements with the shapes of the garden style and
lays out the sand tones and the decoration (PD-067, PD-068; the style type lives in
[`core/garden-style.ts`](../../src/core/garden-style.ts) because `state` stores it);
[`sprites.ts`](../../src/render/sprites.ts) and [`sprite-urls.ts`](../../src/render/sprite-urls.ts)
describe the sprites. It reads worlds and never writes domain or store state. Details:
[rendering.md](rendering.md).

### `ui` – React components

Pages and components grouped by area: `learn/`, `program/`, `simulation/`, `world-editor/`,
`sandbox/`, `create/`, `files/`, `projects/`, `settings/`, plus [`App.tsx`](../../src/ui/App.tsx)
(shell and page switch), [`MainNav.tsx`](../../src/ui/MainNav.tsx) (main navigation, behind „Menü“ on
phones) with [`useDismiss.ts`](../../src/ui/useDismiss.ts) (closes small popups,
[ADR-122](../decisions/ADR-122-small-popups-are-disclosures.md)),
[`ContinueButton.tsx`](../../src/ui/ContinueButton.tsx) („Weiterspielen“ on the start page,
[ADR-121](../decisions/ADR-121-one-suggestion-for-start-page-and-map.md)),
[`ErrorBoundary.tsx`](../../src/ui/ErrorBoundary.tsx) (rescue screen for
rendering errors and the start-up failure screen, [ADR-093](../decisions/ADR-093-error-boundary-and-start-failure-screen.md)),
[`backup-export.ts`](../../src/ui/backup-export.ts) (backup download shared by the settings and the
rescue screen) and CSS in `styles/`.

### `assets` – production graphics

SVG sprites in [`src/assets/sprites/`](../../src/assets/sprites/) with provenance in
[`assets-manifest.json`](../../assets-manifest.json) ([ADR-014](../decisions/ADR-014-license-governance.md)).

### `app` – entry point

[`main.tsx`](../../src/app/main.tsx) only resolves and loads the locale
([`state/language.ts`](../../src/state/language.ts)) and then imports
[`start.tsx`](../../src/app/start.tsx), so every module that shows text or reads content is evaluated
in the active language ([ADR-128](../decisions/ADR-128-english-locale-and-content-overlays.md)).
`start.tsx` runs the bootstrap; when it succeeds, it registers the service
worker ([`pwa.ts`](../../src/app/pwa.ts)) and renders `<App />` inside an `ErrorBoundary`; when it
fails, it logs the error and renders `ErrorScreen` with only „Seite neu laden“ (reload page),
because no store exists to export from.
[`render-lab.ts`](../../src/app/render-lab.ts) is a test-only page for visual regression, built only
with `PANDA_RENDER_LAB=1`.

## Tests next to the modules

Unit tests sit beside the code as `*.test.ts(x)`. Vitest runs them in two projects
([`vitest.config.ts`](../../vitest.config.ts)): `node` for `core`, `simulation`, `persistence`,
`i18n`, `render`, `app` and `tests/{architecture,i18n,spec,tools,golden}`; `dom` (jsdom) for `ui`,
`state` and `tests/integration`. See [build-and-delivery.md](build-and-delivery.md#test-pyramid).
