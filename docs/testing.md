# Test strategy

## Engine

Vitest unit and integration tests against the pure core; at least 90 % statements/branches. `fixtures/golden/engine-cases.json` (actions/sensors) and `fixtures/golden/automaton-cases.json` (validation/runs) as machine-readable expected data for the logic; additional randomized tests for wrap, undo and serialization. In this bundle the golden file is checked only for structure, **not** against an engine that does not exist yet.

## Level reference tests

Every built-in level needs a referenced Mealy automaton per revision. CI runs the same engine as the application **headless** for every required test world with a step limit. The result must be `haltedNormally` and meet all success criteria. Mutation negative tests must show that a deliberately broken solution makes the CI run fail.

## Integration

Graph + table sync, world editor + core, save/load round trips, import migrations, level duplicate/read-only, test world selection and snapshot-based debugger positioning, `(levelId,revision)` progress.

## Browser/Android

Playwright E2E on desktop and mobile viewports (at least a small Android phone size, tablet, wide desktop), real interaction instead of static screenshot snapshots. Android emulator smoke test including data persistence/app restart. Visual regression for all four panda directions, constant blossom size, bonsai/blossom overlay, world sizes 8×8/12×12/20×20 and the editor with many transitions.

## Quality rules

No test may be silently disabled because of instability; expected failure cases belong in negative tests. Record measurements and exact commands in `docs/development/progress.md`. Complete 28-point matrix: `docs/testing/acceptance-matrix.md`.
