# Quality report (2026-11-28)

Result of the hardening round on branch `chore/quality-hardening` (13 commits on top of `287309e` plus the commit with this report; not pushed). Findings and IDs: [QUALITY_AUDIT.md](QUALITY_AUDIT.md); plan and coverage policy: [QUALITY_PLAN.md](QUALITY_PLAN.md). All numbers below come from commands actually run on Windows 11 (Node 26.13.1, pnpm 12.23.0, Python 3.9.7).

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
| F-02 | High / low | More branch tests in `core/level-commands.ts` and `core/automaton-commands.ts` (about 80 % branches each), to widen the 0.6-point margin. |
| F-03 | Medium / low | Messages for unreadable files, a failed version list and a failed quarantine clear (new diagnostic code and texts); a token per file pick. |
| F-04 | Medium / medium | A retry timer with backoff for failed writes (amends ADR-062). |
| F-05 | Medium / low | Blocked profile deletion: wait for or cancel the pending request and tell the learner. |
| F-06 | Medium / low | An error boundary with retry around the lazy graph; retry a failed page chunk once. |
| F-07 | Medium / medium | Remove fixed waits and `networkidle` from the E2E specs; roles instead of CSS classes. |
| F-08 | Low / medium | Split `ProgramGraph.tsx`, `controls.tsx`, `HelpPanel.tsx` along the next feature that touches them. |
| F-09 | Low / low | Move `location.hash` and `reload` behind `platform/` with M8. |
| F-10 | Owner | Decide the two open product questions of the UX round (Q-22). |

## Decisions taken in this round

1. **Fix two data-loss defects although they change behavior slightly** (Q-01, Q-02): the quarantine is atomic, and the app refuses to switch profiles or reload for an update while changes are unsaved, with one new German message. Both follow existing decisions (ADR-064, ADR-062) rather than making new ones, so no new PD or ADR.
2. **Coverage gates per module, no global number**, and the new ones as ratchets below today's values (QUALITY_PLAN.md).
3. **No new dependency**: property tests use the existing seeded generator instead of a property-testing library.
4. **No large refactors**: only two small extractions that made something testable or measurably cheaper; large files and browser APIs in `state` are follow-ups.
5. **Failure paths that need new texts or diagnostic codes stay open** (F-03 to F-06): they are specification changes, not hardening.
6. **The build-time audit advisories are accepted**, not forced away with an override across majors.
7. **Nothing pushed or merged**: merging to `main` deploys (ADR-110); the branch waits for the owner.
