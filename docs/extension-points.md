# Extensibility without scope creep

- **Sensors:** pure sensor function `(world)->value` with a fixed value domain (`SENSOR_DOMAINS`: yes/no, or `none`/`pink`/`white` for `blossomKind`), ID, UI label (i18n). Exactly six in v1; pairs that ask the same question are declared exclusive (`exclusiveSensorOf`, PD-033). No dynamic plugin runtime required.
- **Actions:** pure state transition `(world)->newWorld|error`; `applyActions` runs a rule's sequence (0–20) atomically. Exactly five in v1. Restrictions such as one action per rule are level rules (`ProgramRules`, `programRulesOf(level)`) checked by validation, not by the engine.
- **World objects:** separation of semantic occupancy rules from rendering assets; future new classes require an ADR and golden tests.
- **Topology:** small interface for coordinate neighborhoods; only `torus` is publicly available in v1.
- **Programming models:** do not tie the domain model and execution to React Flow carelessly; later Moore/DFA/NFA views should use separate adapters, not be implemented halfway now.
- **Persistence:** versioned schemas and migration functions, IndexedDB adapter.
- **i18n:** stable keys and pure German v1 dictionaries.
- **Platform:** browser adapters in `src/platform` behind small functions; the Capacitor adapters follow with M8 (postponed).

**Principle:** a clear, small extension point instead of a large generic plugin framework.
