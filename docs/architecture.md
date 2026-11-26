# Architecture

The architecture documentation has moved to [`docs/architecture/`](architecture/README.md).

| Topic | Document |
|---|---|
| Overview, system context, quality goals | [architecture/README.md](architecture/README.md) |
| Modules and import boundaries (ADR-019) | [architecture/modules.md](architecture/modules.md) |
| Domain model, ids, revisions, hashes | [architecture/domain-model.md](architecture/domain-model.md) |
| Simulation, run status, history, level checker | [architecture/simulation.md](architecture/simulation.md) |
| Stores, UI, navigation, learning flow | [architecture/state-and-ui.md](architecture/state-and-ui.md) |
| Storage, autosave, import/export, backups | [architecture/persistence.md](architecture/persistence.md) |
| World renderer, world editor, state diagram | [architecture/rendering.md](architecture/rendering.md) |
| Build, CSP, service worker, CI, tests | [architecture/build-and-delivery.md](architecture/build-and-delivery.md) |
| Learning content as data | [architecture/content.md](architecture/content.md) |

In short: the UI never decides the rules of the game. The framework-free `core` and `simulation`
modules do, and the debugger, the level checker and CI all use that same engine. The graph and the
table are two views of one automaton model; the renderer animates steps but never produces them.
