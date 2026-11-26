# Test strategy

## Engine

Vitest unit and integration tests against the pure core; at least 90 % statements/branches. `fixtures/golden/engine-cases.json` (actions/sensors) and `fixtures/golden/automaton-cases.json` (validation/runs) as machine-readable expected data for the logic; additional randomized tests for wrap, undo and serialization. The TypeScript engine runs every golden case (`tests/golden/engine-cases.test.ts`, `automaton-cases.test.ts`, `acceptor-cases.test.ts`, `task-cases.test.ts` for the further task types); `tools/validate_bundle.py` recomputes them with an independent Python implementation of the rules.

## Level reference tests

Every built-in level (currently 53) needs a referenced automaton per revision in `fixtures/levels/seed-reference-automata.json`. CI (`tests/golden/reference-levels.test.ts`) runs the same engine as the application **headless** for every required test world with a step limit. The result must be `haltedNormally` and meet all success criteria. Mutation negative tests must show that a deliberately broken solution makes the CI run fail.

## Integration

Graph + table sync, world editor + core, save/load round trips, import migrations, level duplicate/read-only, test world selection and snapshot-based debugger positioning, `(levelId,revision)` progress.

## Browser/Android

Playwright E2E on desktop and mobile viewports (at least a small Android phone size, tablet, wide desktop), real interaction instead of static screenshot snapshots. Android emulator smoke test including data persistence/app restart. Visual regression for all four panda directions, constant blossom size, bonsai/blossom overlay, world sizes 8×8/12×12/20×20 and the editor with many transitions.

## Quality rules

No test may be silently disabled because of instability; expected failure cases belong in negative tests. Record measurements and exact commands in `docs/development/progress.md`. Complete 28-point matrix: `docs/testing/acceptance-matrix.md`.
