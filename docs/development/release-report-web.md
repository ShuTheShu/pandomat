# Final report web/PWA – version 1.0.0-rc.1 (M7)

**Date:** 2026-11-26. **Environment:**

- Windows 11 Pro (build 26200), Node.js 26.13.1, pnpm 12.23.0, Python 3.9.7 with jsonschema 3.2.0
- Playwright 1.65.1 with Chromium, Firefox, and WebKit; six projects:
  - Chromium desktop 1440 × 900, tablet landscape 1024 × 768, tablet portrait 768 × 1024, phone 360 × 800
  - Firefox desktop, WebKit desktop

**Basis:** `docs/specification/acceptance-criteria.md` (hard gates, acceptance run, transparent reporting), `docs/testing/acceptance-matrix.md`, `docs/specification/nonfunctional.md`, ADR-036.

Everything here was actually executed on this machine. What did not run is marked **open** and does not count as passed.

## Summary
- **The web/PWA version meets gates 1–5 and 7–10.** Gate 5 is checked automatically by keyboard; the manual pass is pending.
- **Gate 6 (Android)** is open: postponed to M8 by the project owner.
- **The CI** is written but has never run on GitHub (no remote). Every one of its commands ran locally.

## Hard gates

| Gate | Evidence (command/test) | Result |
|---|---|---|
| 1 Type check, lint, unit/integration, PWA build, browser E2E | `pnpm check`; `pnpm build`; `pnpm test:e2e --grep-invert "@pixels"` and `pnpm test:e2e … --grep "@pixels"` (like the CI jobs) | ✅ 438 unit/architecture/golden tests; build with 68 files in the precache; E2E 267 passed, 3 skipped, 0 failed (Firefox axe exception below; keyboard test only in Chromium, gate 5); pixel comparisons 24 passed |
| 2 Core ≥ 90% statements/branches, all engine golden cases | `pnpm test:coverage` (threshold in `vitest.config.ts`), `tests/golden/engine-cases.test.ts`, `automaton-cases.test.ts` | ✅ core 98.2% / 95.3%, simulation 98.1% / 95.3% (functions 100% each); 31 engine and 27 automaton cases |
| 3 Every built-in level with a reference automaton, all required worlds with a normal halt | `tests/golden/reference-levels.test.ts` with the real engine | ✅ 32 of 32 levels, plus negative tests (REF-02/03) |
| 4 All 28 cases of the acceptance matrix demonstrable | table below | ✅ 28 of 28 automated; "web/Android" cases web only |
| 5 Web, tablet, phone without a mouse | `e2e/keyboard-only.spec.ts` in the four Chromium projects, plus `world-editor.spec.ts` (world editor by keyboard), table as a complete editor (PD-010) | ✅ automated; ⏳ manual keyboard pass by a human open |
| 6 Build an Android APK, test in the emulator | – | ⛔ open (M8, postponed by the project owner). No Android build exists, no statement about Android. |
| 7 PWA offline after first load | `e2e/pwa.spec.ts` in all six projects | ✅ |
| 8 Import/export round trip semantically identical, backup without silent overwriting | `src/persistence/import.test.ts`, `src/state/import-plan.test.ts`, `e2e/persistence.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ |
| 9 Licenses clarified, notices implemented | `pnpm licenses:check` (ADR-027) | ✅ 622 packages checked, 51 shipped with license text in `THIRD_PARTY_NOTICES.md`; Android licenses follow with M8 |
| 10 Own graphics with provenance, four panda directions, same blossom size | `docs/legal/asset-licenses.md`, `tests/spec/sprites.test.ts`, render lab baselines | ✅ |

**Known exception:** the axe check „Levelseite mit Ergebnis“ (level page with result) is omitted in Firefox, by decision of the project owner on 2026-11-26. Playwright's Firefox crashes there inside the checking tool; the same check passes in Chromium and WebKit (`docs/testing/accessibility-audit.md`).

## Continuous acceptance run
`e2e/acceptance-run.spec.ts` reproduces the run from `acceptance-criteria.md` completely:

1. New level with an 8 × 8 world and all four object types.
2. Add a second test world.
3. Automaton with two states and own sensors per state.
4. Main world passes; single step forward and back.
5. Second world fails at the step limit; analyze the error, correct the program.
6. All required worlds pass; the progress is visible.
7. Reload: progress and program are preserved.
8. Export, delete, import the level; reproduce the solution again.

**Result:** ✅ in all six browser and viewport projects. ⛔ Open on the Android emulator (M8).

## Acceptance matrix (28 cases)

| Cases | Evidence | Status |
|---|---|---|
| TOR-01–04 torus movement | `src/core/world.test.ts` ("TOR-01..04"), golden `TOR-EAST/WEST/NORTH/SOUTH` | ✅ |
| TOR-05/06 sensors across the edge | golden `SENSOR-ROCK-TORUS`, `SENSOR-BONSAI-TORUS` | ✅ |
| TOR-07/08 pushing across the edge, blocked atomically | `src/core/actions.test.ts` ("TOR-07/TOR-08", added in M7), golden `PUSH-WRAP` | ✅ |
| TOR-09 edge crossing readable, one step | pixel baselines `anim-move-wrap`, `torus-edges`; E2E „Über den Rand“ (across the edge) (L14) | ✅ |
| TOR-10 export/import a torus world | round trip of all built-in levels and of worlds (`src/persistence/import.test.ts`) | ✅ |
| EDIT-01 level creation without login | `e2e/levels.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ web, ⛔ Android open |
| EDIT-02/03 write protection and copy | `src/state/levels.test.ts`, `e2e/levels.spec.ts` | ✅ |
| EDIT-04 debug an own test world individually | `e2e/levels.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ |
| EDIT-05 level file | `src/persistence/import.test.ts`, `e2e/persistence.spec.ts` | ✅ |
| REF-01–04 reference solutions in CI, negative test, step limit, error status | `tests/golden/reference-levels.test.ts` | ✅ |
| REF-05 „Lösbarkeit nicht bestätigt“ (solvability not confirmed) | `src/state/levels.test.ts`, `e2e/levels.spec.ts` | ✅ |
| PROG-01/02/03/07 status and protection of completion | `src/state/levels.test.ts`, `src/state/persistence.test.ts` | ✅ |
| PROG-04 revision | `src/state/levels.test.ts` | ✅ |
| PROG-05 persistence across restart | `src/persistence/database.test.ts`, `e2e/persistence.spec.ts`, `e2e/acceptance-run.spec.ts` | ✅ web, ⛔ Android open |
| PROG-06 backup | `src/state/import-plan.test.ts`, `e2e/persistence.spec.ts` | ✅ |
| PROG-08 pack without learning results | `src/persistence/import.test.ts` | ✅ |

## Nonfunctional requirements

| Requirement | Measurement/evidence | Result |
|---|---|---|
| **Performance 20 × 20** | production build, Chromium headless on this machine, sandbox with a 20 × 20 world (110 rocks, 30 bonsais, 80 blossoms), running program with animation; frame intervals via `requestAnimationFrame`, long tasks via `PerformanceObserver`, 6 s each | Speed „schnell“ (fast): median 16.7 ms, 95% 16.7 ms, 1 long task (68 ms). „Sehr schnell“ (very fast): median 16.7 ms, 95% 16.8 ms, longest interval 83 ms, 4 long tasks (≤ 70 ms). This is a measurement on this machine, **not** a statement about "typical devices", in particular not about school tablets. |
| **Bundle** | `dist/` after `pnpm build` | 68 files, 1.6 MiB (gzip 542 KiB). Entry 411 KiB (gzip 103 KiB); renderer and state diagram are loaded on demand. |
| **Offline** | `e2e/pwa.spec.ts` | ✅ |
| **Input security, CSP** | `src/persistence/import.test.ts` (size, depth, schema, semantics, malicious files); `e2e/pwa.spec.ts` (no CSP violation); `tests/spec/deployment.test.ts` | ✅ |
| **Privacy** | CSP `connect-src 'self'`, no external fonts/CDNs/SDKs (license report) | ✅ |
| **Accessibility** | `docs/testing/accessibility-audit.md`: axe (WCAG 2.2 AA) in all main views, keyboard E2E, reduced motion | ✅ automated; ⏳ manual screen reader pass open |
| **Localizability** | `tests/i18n/completeness.test.ts` | ✅ |
| **Readability for children** | `tests/golden/learn-path.test.ts` (sentence length, informal "du" form) | ✅ |

## CI
- `.github/workflows/web.yml` has three jobs: `check`, `e2e`, and `e2e-windows` (ADR-036).
- **Not run on GitHub:** the repository has no remote.
- **Executed locally** were all commands of the workflow:
  - `pnpm install --frozen-lockfile` (exit 0)
  - `pnpm check`, `pnpm test:coverage`, `pnpm build`
  - both E2E calls with the `@pixels` filter
- The YAML file is syntax-checked (Python `yaml.safe_load`).
- **Risks on the first real run:**
  - deviations of the pixel rendering on the Windows runner
  - differences of the browser builds under Linux
  - the newer `jsonschema` version 4.23 compared with 3.2 locally

## Open until 1.0.0
1. **Manual accessibility pass:** keyboard only, NVDA or comparable (PD-010). This environment has no screen reader.
2. **First CI run on GitHub:** needs a remote; the project owner decides whether and where.
3. **Publication according to `docs/development/deployment.md`:** the project owner decides location and provider.

## Still open (not part of 1.0.0 web)
- **Android (M8):** build, emulator tests, share menu, Android licenses.
- **Decorations:** are stored but not drawn; the design is not decided yet.
- **Several open tabs:** do not synchronize; per document, the last save wins (ADR-032).
- **Sounds:** deferred by the project owner.
