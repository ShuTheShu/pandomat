# `src/core` – domain core

World and torus (`world.ts`), sensors (`sensors.ts`), actions (`actions.ts`), automaton model and two-phase validation (`automaton.ts`), level and success criteria (`level.ts`), diagnostics (`diagnostics.ts`), limits (`limits.ts`, PD-007), canonical serialization (`canonical.ts`, ADR-020), types (`types.ts`).

Pure and deterministic: no imports except `core/`, no DOM/Node/framework APIs, no time, no randomness (ADR-002, ADR-019). Checked with `tsconfig.core.json` without DOM types. Golden tests: `tests/golden/`.
