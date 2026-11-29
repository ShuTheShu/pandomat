# Quality report (2026-11-28)

Result of the hardening round on branch `chore/quality-hardening` (13 commits on top of `287309e` plus the commit with this report), and of the [follow-up round of 2026-11-29](#follow-up-round-2026-11-29) on the same branch. Findings and IDs: [QUALITY_AUDIT.md](QUALITY_AUDIT.md); plan and coverage policy: [QUALITY_PLAN.md](QUALITY_PLAN.md). All numbers below come from commands actually run on Windows 11 (Node 26.13.1, pnpm 12.23.0, Python 3.9.7).

## 1. Starting point

Before the first change (`287309e`): spec check, typecheck, lint, format check, licence check and production build passed; 86 test files with 1078 tests passed and met the coverage gates; `pnpm audit` reported 2 moderate advisories in build-time code. The full E2E run (six projects, 8 workers) had 635 passed, 290 skipped and 5 failed, all on `webkit-desktop` and all 30 s test timeouts under load. Android was not run (M8 postponed; no Android project). Details: [audit, baseline](QUALITY_AUDIT.md#baseline).

## 2. Findings

No P0. Five P1 (two data-loss defects in persistence, a fragile CI gate, test gaps in the core rules, missing gates), thirteen P2 and four P3; the full table with observations, risks, fixes and status is in the [audit](QUALITY_AUDIT.md#findings).

## 3. Improvements

| Commit | Finding | Change | Files |
|---|---|---|---|
| `31690a2` | Q-01 (P1) | Quarantining is one transaction; a failed quarantine write keeps the record | `persistence/database.ts` (+ tests, ADR-064, `persistence.md`) |
| `1906da4` | Q-02 (P1) | `flush()` reports failures and drains; profile switch and update reload never reload over unsaved changes; failures logged | `state/storage.ts`, `state/profiles.ts`, `app/pwa.ts`, `ui/settings/ProfilesSection.tsx`, `de.json` (+ tests, ADR-062, user guide) |
| `ff38f3f` | Q-06 (P2) | `LevelSession.dispose()`: dropped sessions leave the level library | `state/level-session.ts`, `state/workspace.ts`, `state/guide-demo.ts` (+ `workspace.test.ts`) |
| `8ce9fcf` | Q-07 (P2) | The world view frees its WebGL context when it fails to start; a failed outfit load keeps the shown outfit | `render/world-renderer.ts`, `ui/world-editor/WorldView.tsx` |
| `316977d` | Q-04 (P1) | Torus at all four edges: tables for TOR-05..08, shift and quarter-turn properties | `core/torus.test.ts` |
| `d7b0452` | Q-04 | 20-action rule, isolated and order-independent test worlds, stepping back from `error` and `stoppedByUser` | `simulation/*.test.ts` |
| `c1581da` | Q-04 | Migration chain with content, byte-identical round trips (TOR-10), prototype ids through the import | `persistence/import.test.ts` |
| `d1cb91b` | Q-08 (P2) | Diagram fit arithmetic as the tested pure `fitViewport` (ADR-125's open check) | `ui/program/diagram-fit.ts`, `ProgramGraph.tsx` |
| `977ee7b` | Q-19 (P3) | Lint suppression with its reason inline | `ui/learn/PandaFinder.tsx` |
| `81c464d` | Q-09 (P2) | Authoring checks once per level object instead of every render; module tests | `state/task-authoring.ts` |
| `1e8d0f7` | Q-03 (P1) | Merging partly overlapping rules: example and 300-seed property | `core/rule-cases.test.ts` |
| `af98247` | Q-05 (P1) | Coverage gates for `persistence` and `state`; accurate test strategy, commands, troubleshooting, CI README | `vitest.config.ts`, `docs/testing.md`, `environment.md`, `build-and-delivery.md`, `.github/workflows/README.md` |
| `e822bc2` | Q-10, Q-18 (P2) | Documentation corrected against the code; audit result documented | 15 documents, 2 code comments |

User-visible: one new message when a profile switch is refused because saving failed („Deine letzten Änderungen ließen sich nicht speichern. Deshalb bleibt dieses Profil offen. Versuche es gleich noch einmal.“), and the update notice no longer reloads in that case. Nothing else changes for learners.

## 4. Test coverage

`pnpm test:coverage`, statements / branches (lines in parentheses where they matter):

| Module | Before | After | Gate |
|---|---|---|---|
| `core` | 95.5 / 90.1 | 95.9 / 90.6 | 90 (unchanged) |
| `simulation` | 97.3 / 91.4 | 97.3 / 91.8 | 90 (unchanged) |
| `persistence` | 97.7 / 91.6 | 97.9 / 92.1 | new: 95 / 88 / 92 / 95 |
| `state` | 88.8 / 80.4 | 89.5 / 81.7 | new: 85 / 77 / 85 / 87 |
| `ui` | 38.8 / 31.7 | 39.0 / 31.9 | none (E2E) |
| `render` | 32.3 / 35.8 | 31.7 / 35.5 | none (E2E) |
| total | 64.97 / 55.23 | 65.35 / 55.64 | – |

Tests: 1078 in 86 files before, 1128 in 90 files after (+50). The percentages move little because the new tests mostly pin behavior that was executed but not asserted: torus edges, isolation of test worlds, migrated content and round-trip bytes. `render` drops slightly because the renderer's new failure path cannot run without WebGL. Mutation probes: clamping instead of wrapping at the edges fails 12 of the new torus tests; letting `rockLeft` look right fails 8; the quarantine, flush and session tests fail against the old code.

## 5. Verification

Final state (`e822bc2`):

| Command | Result |
|---|---|
| `pnpm check` (spec check, typecheck, lint, format check, all unit/golden/architecture tests, licences) | OK; 90 files, 1128 tests; 762 relative links; 645 packages |
| `pnpm test:coverage` | OK, all four gates met |
| `pnpm build` | OK, 225 precache entries (2471 KiB) |
| `pnpm audit` | 2 moderate (build-time, accepted, see `dependencies.md`), 0 high, 0 critical |
| `python tools/validate_bundle.py` | OK |
| `pnpm test:e2e` (six projects, 8 workers) | 639 passed, 290 skipped, 1 failed: `webkit-desktop` `program.spec.ts:65`, a 30 s test timeout that also failed in the baseline. Run alone together with the four other baseline timeouts (`pnpm test:e2e --project webkit-desktop …`): 5 of 5 passed. All pixel comparisons passed. |

Behavior checks the assignment asked for: all 63 built-in levels stay solvable and every reference automaton passes its required gardens (`tests/golden/reference-levels.test.ts`, part of `pnpm check`); test worlds run independently (new checker test); graph and table stay consistent (`e2e/program.spec.ts`); project files still import (round trips, all 63 levels re-imported); learning progress and formats are unchanged (no schema, hash or database change; `schemaVersion` and `DB_VERSION` stay 1); pixel baselines unchanged and passing in the E2E run.

## 6. Architecture

- **Ownership of subscriptions:** a level session now owns and ends its subscription to the app-lifetime library (`dispose`), so the workspace and the demo can drop sessions without leaks.
- **Persistence contract:** `StorageController.flush()` states whether everything is stored; callers that reload depend on it. The quarantine move is atomic, as ADR-064 always required.
- **Testable seams instead of refactors:** the diagram fit's arithmetic and the authoring checks' cache are small, local extractions. No file was split, no module boundary moved; import directions are unchanged and the architecture test still passes. Import cycles: none at run time.

## 7. Documentation

New: this report, [QUALITY_AUDIT.md](QUALITY_AUDIT.md), [QUALITY_PLAN.md](QUALITY_PLAN.md); a test strategy with commands and coverage gates (`docs/testing.md`); troubleshooting (`environment.md`). Corrected: a non-existent automatic backup before migrations (`security-and-recovery.md`), the CI README, licence and test statements in `build-and-delivery.md`, Android/Capacitor wording, preference scopes, level counts, ADR-019's `lib`, module READMEs, the dependency plan and audit, `CONTRIBUTING.md`. Updated with the fixes: ADR-062, ADR-064, ADR-125, `persistence.md`, `state-and-ui.md`, `rendering.md`, the user guide and the release notes.

## 8. Remaining risks

- The `core` branch gate has 0.6 points of margin; new `core` code needs its branch tests in the same commit.
- Failure paths without feedback (Q-11), no automatic retry of failed writes (Q-12), a blocked profile deletion that completes later (Q-13), failed lazy chunks (Q-14).
- The renderer's failure paths are fixed by review only; there is no WebGL in the unit tests.
- E2E smells (Q-17) and WebKit timeouts under load; Firefox runs without axe.
- Not tested at all: Android (postponed), screen readers (manual pass still open from M6), real quota exhaustion in a browser (simulated with `fake-indexeddb`).

## 9. Recommended follow-ups

| # | Benefit / risk | Follow-up |
|---|---|---|
| F-01 | High / low | Push this branch, open a pull request and let CI (Linux shards, Windows pixels) confirm the results; the owner merges. |
| F-02 | High / low | More branch tests in `core/level-commands.ts` and `core/automaton-commands.ts` (about 80 % branches each), to widen the 0.6-point margin. **Done 2026-11-29** (`d6b97e7`): 100 % and 96 % branches, `core` 98.6 %. |
| F-03 | Medium / low | Messages for unreadable files, a failed version list and a failed quarantine clear (new diagnostic code and texts); a token per file pick. |
| F-04 | Medium / medium | A retry timer with backoff for failed writes (amends ADR-062). |
| F-05 | Medium / low | Blocked profile deletion: wait for or cancel the pending request and tell the learner. |
| F-06 | Medium / low | An error boundary with retry around the lazy graph; retry a failed page chunk once. |
| F-07 | Medium / medium | Remove fixed waits and `networkidle` from the E2E specs; roles instead of CSS classes. |
| F-08 | Low / medium | Split `ProgramGraph.tsx`, `controls.tsx`, `HelpPanel.tsx` along the next feature that touches them. |
| F-09 | Low / low | Move `location.hash` and `reload` behind `platform/` with M8. |
| F-10 | Owner | Decide the two open product questions of the UX round (Q-22). **The reset is decided** (PD-065, `25852c1`); the dock pill on a partial pass is still open. |
| F-11 | Low / low | `LIMIT_EXCEEDED` with the refused value as `actual`, and a code of its own for values that are too small or empty (Q-27; diagnostic catalog and texts). |
| F-12 | Medium / medium | Keyboard use of the graph (Enter opens the details, arrow-key moves are stored as one undo step, click-to-connect selects the new rule), the lock icon on locked action tiles, and a screen-reader pass over the accessible names (Q-29–Q-31). |
| F-13 | Owner | When an introduction that leads only to bonus levels counts as done, so chapter 9 can turn golden (Q-28). |
| F-14 | Medium / low | Make the axe check after „Rückgängig“ in `program.spec.ts` wait until the action row is laid out, or find why „+ Aktion“ is briefly smaller than 24 px in WebKit on Linux (Q-32). |

## Decisions taken in this round

1. **Fix two data-loss defects although they change behavior slightly** (Q-01, Q-02): the quarantine is atomic, and the app refuses to switch profiles or reload for an update while changes are unsaved, with one new German message. Both follow existing decisions (ADR-064, ADR-062) rather than making new ones, so no new PD or ADR.
2. **Coverage gates per module, no global number**, and the new ones as ratchets below today's values (QUALITY_PLAN.md).
3. **No new dependency**: property tests use the existing seeded generator instead of a property-testing library.
4. **No large refactors**: only two small extractions that made something testable or measurably cheaper; large files and browser APIs in `state` are follow-ups.
5. **Failure paths that need new texts or diagnostic codes stay open** (F-03 to F-06): they are specification changes, not hardening.
6. **The build-time audit advisories are accepted**, not forced away with an override across majors.
7. **Nothing pushed or merged**: merging to `main` deploys (ADR-110); the branch waits for the owner.

## Follow-up round (2026-11-29)

The owner asked for F-02 first, found the coverage too low overall, decided the reset question of F-10, and asked to push, open a pull request and merge.

**Approach.** Five agents wrote tests in parallel, each for its own folders (`core` with `render/layout` and `i18n`; `state` with `platform`; `ui/learn`; `ui/program` with `ui/create`; the rest of `ui`), under one brief: behavior and contracts only, doubles only at real boundaries (WebGL, browser APIs jsdom lacks, IndexedDB, the clock), no snapshots, no production code changes, suspected defects reported instead of fixed. The lead reviewed every file (tests, lint, format, typecheck, a scan for sham patterns), wrote the tests for the remaining modules, fixed the defects that were clear, and committed in reviewable parts. One new test was timing-dependent (it asserted before an effect had run) and was fixed before its commit; the full suite then passed three more times in a row with coverage.

**Commits.**

| Commit | Change |
|---|---|
| `25852c1` | PD-065: „Lernpfad zurücksetzen“ also resets the guide bar's explanation; the profile's settings stay and the confirmation says so |
| `55ea9bb`, `6a1f131`, `b9c7d26` | Tests: profile limits and refused deletions, introductions' worlds, „Gleich oder verschieden?“, direct-control attempts, read-only data of a newer database, the update reload |
| `d6b97e7` | F-02: 90 tests for the core commands and the rest of `core` |
| `9dc1f99`, `e8b73e3`, `e1a33f4` | Component tests for all of `src/ui` |
| `0173c50` | Tests for `src/state` and `src/platform` |
| `0194ad7`, `37cfe2f`, `f1b0630`, `cbb680d` | Fixes Q-23 to Q-26 (see the [audit](QUALITY_AUDIT.md#findings-of-the-follow-up-round-2026-11-29)) |
| the commit with this section | Raised and new coverage gates, test strategy, audit, progress log |

**Coverage** (`pnpm test:coverage`, statements / branches):

| Module | 2026-11-28 | 2026-11-29 | New gate |
|---|---|---|---|
| `core` | 95.9 / 90.6 | 99.8 / 98.6 | 97 / 95 / 98 / 97 |
| `simulation` | 97.3 / 91.8 | 98.2 / 94.2 | 95 / 91 / 94 / 96 |
| `persistence` | 97.9 / 92.1 | 98.7 / 93.4 | 96 / 90 / 95 / 97 |
| `state` | 89.5 / 81.7 | 99.8 / 96.3 | 97 / 93 / 97 / 97 |
| `platform` | 71 / – | 100 / 95.8 | 97 / 92 / 97 / 97 (new) |
| `ui` | 39.0 / 31.9 | 97.2 / 91.8 | 94 / 88 / 94 / 95 (new) |
| `render` | 31.7 / 35.5 | 32.3 / 39.7 | none (WebGL) |
| `app` | 41 / – | 52.4 / 44.2 | none (render lab) |
| total | 65.35 / 55.64 | 94.26 / 91.89 | 92 / 89 / 95 / 92 (new) |

Tests: 1128 in 90 files before, 1927 in 149 files after. A gate set above the measured value fails the run (checked with `--coverage.thresholds.statements=99`). What stays uncovered is listed per module in the agents' reports and summed up in [testing.md](../testing.md#coverage-gates): defensive fallbacks no valid input reaches, and code that needs real layout or WebGL.

**Verification.** `pnpm check` (spec check, typecheck, lint, format check, licences; 149 files, 1927 tests; 785 relative links) and `pnpm test:coverage` (all gates) green on Windows; the full suite with coverage passed three more times in a row; `pnpm build` OK (225 precache entries, 2471.90 KiB); no dependency changed (`pnpm audit` as before: 2 moderate build-time advisories). E2E, all six projects with 8 workers: 639 passed, 290 skipped, 1 failed – `firefox-desktop` `acceptors.spec.ts:98` (25 clicks; 30 s test timeout under load, also in its retry), which passes alone 3/3 in about 6 s; the WebKit timeout of the first round did not recur. Pixel baselines unchanged and passing. CI of pull request #8: check job (coverage gates on Linux), the Windows pixel job and three E2E shards passed at once; shard 4 failed on `webkit-desktop` `program.spec.ts:94` with an axe `target-size` finding for „+ Aktion“ (also in its retry) and passed when the job was rerun on the same commit (Q-32). Android not run (M8 postponed).

**Decisions in this round.**

1. **A floor for all of `src`**, next to the per-module gates. On 2026-11-28 a global number was meaningless (65 %); with component tests in jsdom it measures the whole app except the WebGL parts.
2. **Component tests in jsdom instead of E2E coverage measurement.** Collecting coverage from the Playwright runs would need a new dependency for converting V8 coverage; jsdom tests reach the same components faster and assert more precisely. `render/world-renderer.ts` and the render lab stay covered by E2E and pixel baselines only.
3. **Fix what is clearly a defect, leave what needs a decision.** Q-23 to Q-26 changed only wrong output; Q-28 (what counts as done) is the owner's, and Q-29/Q-30 change interaction or pixels, so they are follow-ups (F-12).
4. **PD-065 as the owner's decision, ADR-084 amended**, no new ADR: it narrows an existing decision. Programs in custom levels are still removed by the reset, as the dialog has always said („der Fortschritt aller Level und deine Programme in den Leveln“).

