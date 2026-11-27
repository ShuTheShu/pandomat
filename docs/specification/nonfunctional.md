# Nonfunctional requirements

- **Determinism:** an identical world/automaton snapshot plus identical step input yields a bitwise equivalent serializable successor state.
- **Mobility:** desktop browser, Android phone, and Android tablet from the same code base; documented emulator smoke test.
- **Offline:** after a successful first load or Android installation, full game and editor functionality without a network; local projects available.
- **Performance:** a 20×20 world renders smoothly on typical current devices, also with decoration and a visible debugger; if there are performance problems, measure specifically instead of promising arbitrary FPS.
- **Input security:** JSON import never uses `eval`/dynamic code execution; size limits, schema, unique IDs that never name an `Object.prototype` member (ADR-095), integer coordinates, and version check. Endless runs are limited by a step quota/stop.
- **Privacy:** no user account, no analytics, no cloud, no third-party tracking SDKs; local progress and export possible.
- **Reliability:** atomic actions, undo/redo, recovery, no silent storage conflicts. A programming error while rendering shows a rescue screen with a backup export instead of a blank page; a failed start-up shows a reload screen (ADR-093).
- **Hosting:** the static build uses relative paths and runs under any URL path (ADR-094).
- **Maintainability:** strict TypeScript types, framework-free domain logic, clear modules, ADRs, unit/integration/E2E tests.
- **Test coverage:** core >=90% statement/branch; broad golden/property-based tests; visual regression including sprite scaling.
- **Localizability:** German UI entirely through key-based translation files; no hard-coded UI texts in components.
- **License compliance:** exact versions, dependencies, correct notices for npm and Android in the repo; project license MIT / CC BY 4.0 (PD-039).
- **Accessibility:** focus, keyboard, alternative table operation, contrasts, reduced motion, and dynamic status labels.
