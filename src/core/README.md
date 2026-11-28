# `src/core` – domain core

World and torus (`world.ts`), sensors (`sensors.ts`), actions (`actions.ts`), automaton model and two-phase validation (`automaton.ts`), acceptors (`acceptor.ts`), levels and success criteria (`level.ts`), editor commands (`*-commands.ts`), one rule per case (`rule-cases.ts`), locks, guides, help and lessons, diagnostics, limits (PD-007), canonical serialization (ADR-020) and the types. What each file owns: [`docs/architecture/modules.md`](../../docs/architecture/modules.md#core--domain-model-and-rules).

Pure and deterministic: no imports except `core/`, no DOM/Node/framework APIs, no time, no randomness (ADR-002, ADR-019). Checked with `tsconfig.core.json` without DOM types. Golden tests: `tests/golden/`.
