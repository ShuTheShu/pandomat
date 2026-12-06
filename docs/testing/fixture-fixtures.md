# Test families, data formats, and evidence

- `fixtures/golden/engine-cases.json`: atomic action golden cases and sensor queries; normative from `game-semantics.md`.
- `fixtures/golden/automaton-cases.json`: automaton validation and complete runs; normative from `diagnostics-and-run-status.md` and PD-005/PD-006/PD-011/PD-033.
- `fixtures/golden/acceptor-cases.json`: acceptor runs on beds with and without a trap (PD-012, PD-076; stored as `stage`).
- `fixtures/golden/task-cases.json`: the further task types (PD-034): computed answers of predict questions, cycle proofs, edit locks and the state limit, acceptor equivalence, validation of the new level fields.
- `src/content/levels/builtin-levels.json` (shipped levels) + `fixtures/levels/seed-reference-automata.json` (reference automata that are not shipped): **63** built-in levels in 10 chapters (5 direct-control, 43 program and 15 acceptor levels; order in `src/content/learn-path.json`), and one machine-readable reference per level and revision: 57 reference automata and the reference answer of the distinguish level; predict levels have none, their given program plays that role (PD-034). Program and direct-control levels have visible required test worlds, acceptor levels example words. `tests/golden/reference-levels.test.ts` runs every reference with the real TypeScript engine; a level whose reference fails turns CI red.
- `fixtures/schemas/`: JSON schema structure specifications. Shared definitions in `common-v1.schema.json`; `$id` matches the file name (ADR-021). Some **semantic** constraints are deliberately not encoded in the schema and must be validated in the engine (unique occupancy, bounds, transition overlap, ID reachability).
- `docs/testing/acceptance-matrix.md`: 28 cross-cutting product acceptance tests.
- `docs/testing/visual-regression.md`: image/mobile acceptance criteria.

`tools/validate_bundle.py` (part of `pnpm check`) is an independent Python check of data, schemas, golden cases and reference solutions. It complements the TypeScript tests; a bug shared by the engine and its tests cannot pass both.
