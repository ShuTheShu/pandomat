# `src/core` – Fachkern

Welt und Torus (`world.ts`), Sensoren (`sensors.ts`), Aktionen (`actions.ts`), Automatenmodell und zweiphasige Validierung (`automaton.ts`), Level und Erfolgskriterien (`level.ts`), Diagnosen (`diagnostics.ts`), Grenzen (`limits.ts`, PD-007), kanonische Serialisierung (`canonical.ts`, ADR-020), Typen (`types.ts`).

Rein und deterministisch: keine Imports außer `core/`, keine DOM-/Node-/Framework-APIs, keine Zeit, kein Zufall (ADR-002, ADR-019). Wird mit `tsconfig.core.json` ohne DOM-Typen geprüft. Golden-Tests: `tests/golden/`.
