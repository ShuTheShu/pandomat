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

State stores are tested in jsdom with `fake-indexeddb`: autosave, the repository (versions, quarantine, a failing quarantine write, read-only and unavailable modes), import plans, backups, progress, profiles and level sessions. Only platform boundaries are replaced by test doubles (the reload of a profile switch, the clock).

## Coverage gates

Measured on 2026-11-28 with `pnpm test:coverage` (statements / branches); the gates are set in [`vitest.config.ts`](../vitest.config.ts) and fail CI.

| Module | Measured | Gate (statements, branches, functions, lines) | Why |
|---|---|---|---|
| `src/core` | 95.9 % / 90.6 % | 90 / 90 / 90 / 90 | The rules of the game (BOOTSTRAP, `nonfunctional.md`). |
| `src/simulation` | 97.3 % / 91.8 % | 90 / 90 / 90 / 90 | Runs, history, level checker. |
| `src/persistence` | 97.9 % / 92.1 % | 95 / 88 / 92 / 95 | Import checks and stored data: a regression can lose data. |
| `src/state` | 89.5 % / 81.7 % | 85 / 77 / 85 / 87 | Use cases, autosave, sessions. |
| `src/ui`, `src/render`, `src/platform`, `src/app` | 39 %, 32 %, 71 %, 41 % | none | They need a real browser (PixiJS/WebGL, React Flow layout, service worker, downloads); the E2E suite covers them in six browser projects. |

The two new gates are ratchets a few points below the measured values: they stop a silent drop without forcing tests for their own sake. Raise them when the measured values rise; never lower them to make a change pass. The `core` branch gate has the least margin (0.6 points); new branches in `core` need their tests in the same commit.

## Browser

Playwright runs six projects (Chromium desktop, tablet landscape, tablet portrait and phone, Firefox and WebKit desktop; PD-010) with the German locale against the production build. axe checks every main view for serious or critical violations (not in Firefox, where axe crashed the content process). In CI the E2E job runs on Linux in four shards without the pixel comparisons, and a Windows job runs only `@pixels` against the Windows baselines. Under heavy local load (8 workers plus other work), single WebKit tests can hit the 30 s test timeout; they pass when run alone (see the progress log).

Android has no tests: M8 is postponed by the project owner, and nothing is claimed to work on Android.

## Rules

- Tests start with the acceptance ID if one exists (`TOR-07 …`); E2E tests use roles and labels where the app offers them.
- No test may be disabled because it is unstable: fix it, or turn the expected failure into a negative test. Conditional skips state their reason (`test.skip(isMobile, 'no mouse wheel on phones')`).
- Record measurements and exact commands in `docs/development/progress.md`. Complete 28-point matrix: [`docs/testing/acceptance-matrix.md`](testing/acceptance-matrix.md).
