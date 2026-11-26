# Test families, data formats, and evidence

- `fixtures/golden/engine-cases.json`: atomic action golden cases and sensor queries; normative from `game-semantics.md`.
- `fixtures/golden/automaton-cases.json`: automaton validation and complete runs; normative from `diagnostics-and-run-status.md` and PD-005/PD-006.
- `src/content/levels/builtin-levels.json` (shipped levels) + `fixtures/levels/seed-reference-automata.json` (reference automata that are not shipped): **nine** built-in levels (learning path according to PD-008), each with two visible required worlds, and machine-readable reference automata. They are released only once they pass the real TypeScript core engine.
- `fixtures/schemas/`: JSON schema structure specifications. Shared definitions in `common-v1.schema.json`; `$id` matches the file name (ADR-021). Some **semantic** constraints are deliberately not encoded in the schema and must be validated in the engine (unique occupancy, bounds, transition overlap, ID reachability).
- `docs/testing/acceptance-matrix.md`: 28 cross-cutting product acceptance tests.
- `docs/testing/visual-regression.md`: image/mobile acceptance criteria.

Beforehand, `tools/validate_bundle.py` runs an independent Python data/seed sanity check. This is **no substitute for the later web/Android/core implementation**.
