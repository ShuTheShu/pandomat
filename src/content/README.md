# `src/content` – shipped content

Built-in levels of the learning path (`levels/builtin-levels.json`, PD-008). The learning path is in `learn-path.json`, the glossary in `glossary.json`. The introduction pages before levels with something new come from `lessons.json` (PD-016, ADR-046): title, introduction and sections with example programs and „Probier es aus“ (Try it out) tasks. `tests/golden/lessons.test.ts` checks them. Read-only; solvability is checked in CI with the unshipped reference automata from `fixtures/levels/` (PD-003). May import only types from `core/` (ADR-019).
