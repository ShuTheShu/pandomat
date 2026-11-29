# Test strategy

Where each kind of test lives and what it guards: [test pyramid](architecture/build-and-delivery.md#test-pyramid). This page says how to run them, which rules they follow, and what the coverage gates are. The latest measured results are in [`docs/development/progress.md`](development/progress.md) and [`docs/quality/QUALITY_REPORT.md`](quality/QUALITY_REPORT.md).

## Commands

| Goal | Command |
|---|---|
| All unit, golden, architecture and spec tests | `pnpm test` |
| The same, re-running on every change | `pnpm test:watch` |
| With the coverage gates of CI | `pnpm test:coverage` (HTML report in `coverage/`) |
| One file or folder | `pnpm exec vitest run src/core/torus.test.ts` (run `pnpm schemas:build` once before, `pnpm test` does it) |
| One Vitest project | `pnpm exec vitest run --project node` (core, simulation, persistence, …) or `--project dom` (state, ui, integration, jsdom) |
| All E2E tests (builds first) | `pnpm test:e2e` |
| One spec or one browser project | `pnpm test:e2e e2e/levels.spec.ts --project chromium-desktop` |
| Only the pixel comparisons | `pnpm test:e2e --grep "@pixels" --project chromium-desktop` (baselines are Windows files, ADR-052) |
| Renew pixel baselines (a deliberate, reviewed commit) | `pnpm test:e2e --grep "@pixels" --update-snapshots` |
| Everything CI's `check` job runs | `pnpm check`, then `pnpm test:coverage` and `pnpm build` |

`PLAYWRIGHT_PORT=4180 pnpm test:e2e` lets two checkouts test side by side. Playwright always builds and starts its own preview server; it never reuses a running one.

## Engine and simulation

- **Golden fixtures.** `fixtures/golden/engine-cases.json` (actions, sensors), `automaton-cases.json` (validation, runs), `acceptor-cases.json` and `task-cases.json` are normative expected data. `tests/golden/*-cases.test.ts` run them unchanged against the TypeScript engine, and `tools/validate_bundle.py` recomputes them with an independent Python implementation. Fixtures are never adapted to the code.
- **Property tests** use the seeded generator in [`tests/support/prng.ts`](../tests/support/prng.ts), so every failure is reproducible by its seed; no property-testing library is needed:
  - torus (`src/core/torus.test.ts`): shifting a world across the edges and turning a square world by 90° change no sensor reading and no action outcome; counters assert that every edge was crossed;
  - runs (`src/simulation/run.test.ts`): snapshots rebuilt from the history equal the forward run for random programs;
  - rules (`src/core/rule-cases.test.ts`): merging overlapping rules keeps each case with the rule that had it first.
- **Mutation probes.** A new property or table test is checked once against a deliberately broken engine (for example clamping instead of wrapping); the commit message names the result.

## Levels and content

Every built-in level (63, in 10 chapters) has a reference per revision in `fixtures/levels/seed-reference-automata.json`: 57 reference automata and one reference answer of the distinguish level. `tests/golden/reference-levels.test.ts` runs each automaton headless with the app's engine on every required test world; the result must be `haltedNormally` with all criteria met, and a deliberately broken solution must fail (REF-01, REF-02). Predict levels prove that every question has a computed answer. The other content tests are listed in [content.md](architecture/content.md#what-guards-the-content).

## Stores and persistence

State stores are tested in jsdom with `fake-indexeddb`: autosave, the repository (versions, quarantine, a failing quarantine write, read-only and unavailable modes), import plans, backups, progress, profiles, level sessions, the app-wide stores of `hooks.ts` and the platform adapters (`src/platform/*.test.ts`). Only platform boundaries are replaced by test doubles (the reload of a profile switch, the clock, `navigator.storage`, downloads).

## Coverage gates

Measured on 2026-11-29 with `pnpm test:coverage` (statements / branches); the gates are set in [`vitest.config.ts`](../vitest.config.ts) and fail CI.

| Scope | Measured | Gate (statements, branches, functions, lines) | Why |
|---|---|---|---|
| all of `src` | 94.3 % / 91.9 % | 92 / 89 / 95 / 92 | A floor for everything, counted over every file (also those of the globs below). |
| `src/core` | 99.8 % / 98.6 % | 97 / 95 / 98 / 97 | The rules of the game (BOOTSTRAP, `nonfunctional.md`). |
| `src/simulation` | 98.2 % / 94.2 % | 95 / 91 / 94 / 96 | Runs, history, level checker. |
| `src/persistence` | 98.7 % / 93.4 % | 96 / 90 / 95 / 97 | Import checks and stored data: a regression can lose data. |
| `src/state` | 99.8 % / 96.3 % | 97 / 93 / 97 / 97 | Use cases, autosave, sessions. |
| `src/platform` | 100 % / 95.8 % | 97 / 92 / 97 / 97 | Browser adapters: storage, files, preferences, profiles. |
| `src/ui` | 97.2 % / 91.8 % | 94 / 88 / 94 / 95 | Components in jsdom: what learners see and can do. |
| `src/render`, `src/app` | 32 %, 52 % | none | The PixiJS renderer and the render lab need WebGL; their pure parts (`render/layout.ts`, `app/pwa.ts`) have unit tests, the rest is covered by the E2E suite and the pixel baselines. |

The gates are ratchets a few points below the measured values: they stop a silent drop without forcing tests for their own sake. Raise them when the measured values rise; never lower them to make a change pass. New code brings its tests in the same commit.

### Component tests

UI tests run in jsdom (`*.test.tsx` under `src/ui`) with Testing Library and query by role, label and German text. Test doubles stay at real boundaries: `src/render/world-renderer.ts` is replaced with `vi.mock` because PixiJS needs WebGL, and browser APIs jsdom lacks (`ResizeObserver`, `DOMMatrixReadOnly`, `matchMedia`, `IntersectionObserver`, `HTMLDialogElement.showModal`, pointer capture, `URL.createObjectURL`) are stubbed inside the test file and restored. The app's own stores and the engine are never mocked. React Flow renders in jsdom once `ResizeObserver`, `DOMMatrixReadOnly` and element sizes are stubbed (see `src/ui/program/ProgramGraph.test.tsx`). The app stores are singletons: a test that resets them calls `cleanup()` first in its `afterEach`, because the shared `cleanup()` of `tests/setup-dom.ts` runs after it, and a still-mounted page would create new sessions on the reset stores. Tests that need fresh singletons re-import `src/state/hooks.ts` after `vi.resetModules()` (`src/state/hooks.test.ts`).

## Browser

Playwright runs six projects (Chromium desktop, tablet landscape, tablet portrait and phone, Firefox and WebKit desktop; PD-010) with the German locale against the production build. axe checks every main view for serious or critical violations (not in Firefox, where axe crashed the content process). In CI the E2E job runs on Linux in four shards without the pixel comparisons, and a Windows job runs only `@pixels` against the Windows baselines. Under heavy local load (8 workers plus other work), single WebKit tests can hit the 30 s test timeout; they pass when run alone (see the progress log).

Android has no tests: M8 is postponed by the project owner, and nothing is claimed to work on Android.

## Rules

- Tests start with the acceptance ID if one exists (`TOR-07 …`); E2E tests use roles and labels where the app offers them.
- No test may be disabled because it is unstable: fix it, or turn the expected failure into a negative test. Conditional skips state their reason (`test.skip(isMobile, 'no mouse wheel on phones')`).
- Record measurements and exact commands in `docs/development/progress.md`. Complete 28-point matrix: [`docs/testing/acceptance-matrix.md`](testing/acceptance-matrix.md).
