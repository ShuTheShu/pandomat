# Quality audit (2026-11-28)

A hardening round on the finished web version (`1.0.0-rc.1`, branch `chore/quality-hardening`), with no new features, no redesign and no change to the game rules. This page records the starting point and every finding with its priority. What was planned: [QUALITY_PLAN.md](QUALITY_PLAN.md); what was done and measured: [QUALITY_REPORT.md](QUALITY_REPORT.md).

## Architecture in brief

The app is one pnpm package with eleven modules under `src/`; allowed imports are fixed in [ADR-019](../decisions/ADR-019-project-structure-and-module-boundaries.md) and enforced by `tsconfig.core.json`, ESLint and `tests/architecture/` (details: [modules.md](../architecture/modules.md)).

```mermaid
flowchart LR
  ui["ui<br/>React pages, table, graph"]
  render["render<br/>PixiJS world"]
  state["state<br/>Zustand stores, use cases,<br/>autosave, sessions, clock"]
  sim["simulation<br/>step, run, history,<br/>level checker"]
  core["core<br/>world, sensors, actions,<br/>automaton, level, commands"]
  pers["persistence<br/>import chain, IndexedDB,<br/>export, hashes"]
  plat["platform<br/>localStorage, downloads,<br/>lifecycle"]
  content["content<br/>63 levels, path, lessons"]
  idb[("IndexedDB<br/>one database per profile")]
  ui --> state
  ui --> render
  state --> sim --> core
  state --> pers --> core
  state --> plat
  state --> content
  pers --> idb
```

- **Engine:** pure functions over immutable worlds; one step reads sensors once, applies the rule's actions to a working copy and commits or rolls back completely (`core/actions.ts`, `simulation/step.ts`). The interactive run (`simulation/run.ts`) is a state machine `Run -> Run`; the history replays from checkpoints every 100 steps and forks on a new step after stepping back (`simulation/history.ts`).
- **Levels and test worlds:** `simulation/level-checker.ts` runs one automaton headless on every test world; completion is decided in `state/level-session.ts` from results bound to level revision and a semantic automaton hash.
- **Persistence:** every file and every stored record passes one chain (`persistence/import.ts`): size, depth, `JSON.parse`, format, version and migration, Ajv schema, semantic checks. IndexedDB (`persistence/database.ts`) keeps five versions per document and a quarantine; `state/storage.ts` debounces writes per document.
- **UI:** components read stores through hooks and call store actions; graph and table edit one program editor store (ADR-009). PixiJS and React Flow are lazy-loaded.
- **Platform:** browser adapters only; the Capacitor build (M8) is postponed, the `@capacitor/*` packages are installed but unused.

Import cycles (scan of static imports, 174 source files): none at run time; one type-only cycle `core/guide.ts` ↔ `core/types.ts`, erased by the compiler.

## Baseline

Measured on Windows 11 before the first change (commit `5f038a0`), Node 26.13.1, pnpm 12.23.0, Python 3.9.7.

| Check | Command | Result |
|---|---|---|
| Specification bundle | `pnpm spec:check` | OK: 126 ADRs, 66 diagnostic codes, 739 relative links, all golden cases and 63 seed levels |
| Typecheck | `pnpm typecheck` | OK |
| Lint | `pnpm lint` | OK, 0 warnings |
| Format | `pnpm format:check` | OK |
| Unit, golden, architecture tests | `pnpm test:coverage` | 86 files, 1078 tests passed; gates met |
| Coverage (statements / branches) | same | total 64.97 % / 55.23 %; core 95.5 / 90.1, simulation 97.3 / 91.4, persistence 97.7 / 91.6, state 88.8 / 80.4, ui 38.8 / 31.7, render 32.3 / 35.8 |
| Licenses | `pnpm licenses:check` | OK, 645 packages |
| Production build | `pnpm build` | OK, 225 precache entries (2470 KiB) |
| Dependency audit | `pnpm audit` | 2 moderate advisories, both in build-time code (`vite-plugin-pwa > workbox-build > glob`, `> minimatch`), none in shipped packages |
| E2E | `pnpm test:e2e` (8 workers, all six projects) | 635 passed, 290 skipped, 5 failed: all `webkit-desktop`, all 30 s test timeouts while the machine was also running unit tests and three code audits (the progress log of the UX round reports the same pattern) |
| Android | – | not run: M8 is postponed by the project owner; there is no Android project |

## Findings

Priorities as in the assignment: **P0** data loss, security, wrong game semantics, severe instability; **P1** relevant test gaps, fragile architecture, insufficient error handling, broken builds; **P2** coupling, duplication, needless complexity, insufficient documentation; **P3** cosmetic. *Status* names the commit of the fix or why it stays open.

No P0 finding: the engine follows `game-semantics.md` in every checked point (atomic steps, sensors before actions, torus, end snapshot, step limit), the import chain rejects every malformed input tried, and no user text is rendered as HTML.

### P1

| ID | Where | Observation | Risk | Fix | Benefit / regression risk | Tests | Status |
|---|---|---|---|---|---|---|---|
| Q-01 | `persistence/database.ts` `readAll` | An invalid record was deleted in its store's transaction and added to the quarantine in a second one. | A failed second write (quota, damaged store) deletes the record: data loss against ADR-064. | One transaction over the store and `quarantine`, aborted as a whole on failure; close the database when loading fails. | No lost records / low: same data, one transaction. | Two regression tests (thrown and failed-request errors), both red before the fix. | Fixed, `4a0eb2f` |
| Q-02 | `state/storage.ts`, `state/profiles.ts`, `app/pwa.ts` | `flush()` resolved even when a write failed; the profile switch and the update reload then reloaded the page. | The queued changes exist only in memory: lost on reload. | `flush()` resolves `false` while a write failed and drains changes made during the flush; switch and update do not reload then; the switch reports `unsaved`; failures are logged. | No lost changes / low: only the failure path changes; one new German text. | Flush result, replaced failed write, draining, debounce restart, refused switch. | Fixed, `b446fe8` |
| Q-03 | `src/core/**` coverage gate | Branch coverage 90.1 % against a hard 90 % gate. | Any new untested branch in `core` turns CI red; the margin invites weak tests to make it pass. | Branch tests where real behavior was untested (`rule-cases.ts` partial merges). | 90.6 % / none. | Property test over 300 seeds. | Improved, `75e46cd`; margin still small (see report) |
| Q-04 | tests | Gaps against the assignment's list (B1): `rockLeft`/`rockRight` never across an edge, `rockFront`/`bonsaiFront` only at two edges, pushing only across the east edge; no rule with the full 20 actions; no check that test worlds stay unchanged and independent of order; stepping back from `error`/`stoppedByUser` untested; migrations and project/pack round trips only checked `.ok`; prototype names only checked as level ids. | Regressions in exactly the rules the product is about would pass CI. | Table tests per edge, metamorphic torus properties, simulation and persistence tests. | Confidence / none (tests only). | 28 new tests, two mutation probes. | Fixed, `ae9dd7e`, `b8ff629`, `8008ee0` |
| Q-05 | `vitest.config.ts` | Coverage gates only for `core` and `simulation`. | `persistence` (import, storage) and `state` (autosave, sessions) could lose tests unnoticed. | Ratchets a few points below the measured values; no global number (UI and renderer need a browser). | Regression guard / none. | Counter-check: a 99 % gate fails as expected. | Fixed, see report |

### P2

| ID | Where | Observation | Risk | Fix | Status |
|---|---|---|---|---|---|
| Q-06 | `state/level-session.ts`, `workspace.ts`, `guide-demo.ts` | Each level session subscribed to the app-lifetime level library and dropped the unsubscribe; sessions are dropped on every reset, retry, restart, task-shape edit in the level editor and demo start. | Memory grows with every dropped session; stale listeners run on every library change. | `LevelSession.dispose()`; tests count listeners. | Fixed, `5774da5` |
| Q-07 | `render/world-renderer.ts`, `ui/world-editor/WorldView.tsx` | A failed texture load after `app.init` left the Pixi application (canvas, WebGL context) alive; a failed outfit load left the renderer believing it showed the new outfit and an unhandled rejection. | Browsers allow few WebGL contexts; failures repeat on navigation. | Destroy on failure; fall back to the shown outfit; log. Not unit-testable without WebGL. | Fixed, `3ba990d` |
| Q-08 | `ui/program/ProgramGraph.tsx` | The diagram fit (ADR-125) had no unit test; its arithmetic sat next to DOM measuring. | Zoom limits could change unnoticed. | Pure `fitViewport` with tests, arithmetic unchanged. | Fixed, `0c132ff` |
| Q-09 | `ui/create/LevelEditorPage.tsx`, `state/task-authoring.ts` | `authoringDiagnostics` (full simulations) ran on every render, i.e. every keystroke. | Sluggish editor with large levels. | Cache per immutable level object; tests for the module (20 % covered before). | Fixed, `96d1f97` |
| Q-10 | docs | Stale or wrong statements: a promised automatic backup before database migrations that does not exist (`security-and-recovery.md`); CI README without the GitHub remote, the shards and `deploy`; test strategy with 53 levels, migration and Android tests that do not exist; licence "undecided"; `lib` ES2022 in ADR-019; platform and mobile docs in present tense for the unbuilt Android adapters; outdated module READMEs; missing commands and troubleshooting. | Maintainers trust a safety net that is not there; wrong commands. | Corrected against the code (each statement checked by grep). | Fixed, see report |
| Q-11 | `ui/files/VersionList.tsx`, `ui/files/FileImportButton.tsx`, `state/files.ts` (`clearQuarantine`), `state/hooks.ts` (`setMeta` of `persistenceRequestedAt`) | Rejections are not handled: the version list stays at „Versionen werden geladen …“, a file that cannot be read (`file.text()` rejects) shows nothing, clearing the quarantine fails silently; a slow first file read can overwrite the result of a second pick. No global `unhandledrejection` handler. | Rare failure paths without feedback. | Needs new user texts or a new diagnostic code (catalog, i18n, test): a specification change, not a hardening fix. | Open, follow-up F-03 |
| Q-12 | `state/storage.ts` | Failed writes are retried only with the next change, flush or when the app is hidden; no timer. | The status stays „Speichern fehlgeschlagen“ until the learner does something. | A retry timer with backoff; changes ADR-062 behavior, so it needs a decision. | Open, F-04 |
| Q-13 | `platform/profiles.ts` `deleteProfileDatabase` | On `blocked` the profile stays listed, but the pending delete request still deletes the database once the other tab closes. | A listed profile with silently emptied data. | Show the state or cancel; needs a UX decision. | Open, F-05 |
| Q-14 | `ui/App.tsx`, `ui/program/ProgramPane.tsx` | `React.lazy` caches a rejected chunk import (e.g. offline after an update); the graph chunk has no boundary of its own, so a failed React Flow chunk replaces the whole level page with the rescue screen. | Rare, but the rescue screen calls it a programming error. | A boundary around the graph with a retry; new text. | Open, F-06 |
| Q-15 | `ProgramGraph.tsx` (862 lines), `controls.tsx` (700), `HelpPanel.tsx` (677), `world-renderer.ts` (637), `level-session.ts` (618) | Several responsibilities per file. | Harder reviews. | Split only along a concrete change; no refactor for its own sake in this round. | Open, F-08 |
| Q-16 | `state/navigation.ts` (`location.hash`, `hashchange`), `ui/ErrorBoundary.tsx` (`location.reload`) | Browser APIs outside `platform/` (coding guidelines §3; the import rules do not catch it). | The Android build would have to find them. | Move behind `platform/` with M8. | Open, F-09 |
| Q-17 | `e2e/*.spec.ts` | Smells: fixed waits (`lessons.spec.ts` `waitForTimeout(1500)`, `program.spec.ts` `waitForTimeout(300)` in a poll), `networkidle` in six specs, CSS-class locators in `program.spec.ts` and `lessons.spec.ts`. | Flakiness under load; tests tied to markup. | Replace by web-first assertions and roles where the app offers them. | Open, F-07 |
| Q-18 | build-time dependencies | `glob` 11.1.0 and `minimatch` 10.2.6 advisories (moderate) through `workbox-build`. | Build-time only, fixed patterns, no untrusted input. | Accepted and documented in `dependencies.md`; re-check with the next `vite-plugin-pwa`. | Accepted |

### P3

| ID | Where | Observation | Status |
|---|---|---|---|
| Q-19 | `ui/learn/PandaFinder.tsx` | `eslint-disable` without the `-- reason` that §8 requires (the reason stood above). | Fixed, `b919da1` |
| Q-20 | `ui/learn/useFitWorldHeight.ts` | Copies the renderer's fit constants; its smallest cell (48 px) differs from the renderer's follow threshold (40 px). Changing either changes the layout. | Open, documented here |
| Q-21 | `core/guide.ts` ↔ `core/types.ts` | Type-only import cycle. | Open, harmless |
| Q-22 | ADR-123, ADR-117 / PD-064 | Two product questions left open by the UX round: whether „Lernpfad zurücksetzen“ resets the slim guide's intro flag, and the dock's „✓ Geschafft“ for the shown garden while the result box is red on a partial pass. | The reset is decided by the owner (PD-065) and implemented, `f0945b7`; the dock pill stays open for the owner |

## Findings of the follow-up round (2026-11-29)

The owner asked for F-02 and for more coverage overall. Writing component and use-case tests for every module turned up these findings; each fix comes with a test that fails on the old code.

| ID | Prio | Where | Observation | Status |
|---|---|---|---|---|
| Q-23 | P2 | `ui/world-editor/SizeDialog.tsx` | An emptied „Breite“ or „Höhe“ showed „Der Garten ist NaN × 5 Felder groß; …“ to the learner. | Fixed, `11149f5` |
| Q-24 | P2 | `state/workspace.ts` (ADR-097) | A taken-over program that is semantically the example (renamed states) said „Übernommen aus …“ on the first visit and „Dein Programm aus … fehlt noch“ after a reload. | Fixed, `5cd70d3`; ADR-097 states the corrected rule |
| Q-25 | P3 | `ui/learn/HelpPanel.tsx` | „Warum stimmt meine Antwort nicht?“ printed two full stops after outcome answers („Er hält an..“). | Fixed, `fc8a2ae` |
| Q-26 | P3 | `ui/program/ProgramGraph.tsx` | Moving a state with the arrow keys was announced as „Zustand verschoben nach down“ (React Flow's English key name). | Fixed, `8e5f415` |
| Q-27 | P3 | `core/level-commands.ts:39`, `core/automaton-commands.ts:24` | The `limit()` helper always reports `actual: max + 1`; an empty title or a too-low value is reported as `LIMIT_EXCEEDED` with a made-up `actual`. The German text shows only `{max}`, so nothing wrong is visible today. | Open (F-11) |
| Q-28 | P2 | `state/lessons.ts:212`, `ui/learn/BookPage.tsx:34` (PD-031, ADR-089) | An introduction that leads only to bonus levels (L40, L63) never counts as done, so chapter 9 „Wörter und Sprachen“ never shows „Alles geschafft!“ even with every level completed. What should count is a product question. | Open for the project owner |
| Q-29 | P2 | `ui/program/ProgramGraph.tsx:789-799` | Keyboard use of the graph: Enter selects a state or line for React Flow but does not open the details panel; an arrow-key move is not stored (no undo step, ADR-039, and the next change puts the state back); click-to-connect selects the target state instead of the new rule. The table is the documented keyboard path (PD-010), so the impact is limited. | Open (F-12) |
| Q-30 | P3 | `ui/program/controls.tsx:145` (ADR-096) | Locked action tiles show only a dashed border, without the lock icon and „gesperrt“ that ADR-096 names for locked parts; locked conditions and targets have them. Changing it changes pixels. | Open (F-12) |
| Q-32 | P2 | `e2e/program.spec.ts:120` | In the pull request's first CI run, axe reported `target-size` for `.add-action-toggle` („+ Aktion“) on `webkit-desktop` (Linux) after „Rückgängig“, in the test and its retry; the rerun of the same commit passed, `main` passed the day before, and neither the tile's CSS nor `controls.tsx` changed. Probably axe measures while the row is still laid out again. | Open (F-14) |
| Q-31 | P3 | `ui/learn/WordList.tsx:371`, `ui/program/controls.tsx:260` | Accessible names in jsdom: example-word buttons join their parts without a separator („leersoll: Ja“), and the sensor picker's exclusivity reason is part of both the name and the description. Needs a check with a real screen reader. | Open (F-12) |

