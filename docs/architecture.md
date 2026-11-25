# Architektur (Zielzustand)

```text
React UI / i18n / responsive navigation
     ├── Mealy-Graph (@xyflow/react)
     ├── Transition Table (React)
     ├── World Editor (PixiJS)
     ├── Level Editor / Lesson UI
     └── Debugger / Project Library
               │ strict typed commands / selectors
          Application State (Zustand)
               │
      ┌────────┴────────┐
  Domain Core       Persistence / IO
  ├── world          ├── IndexedDB
  ├── sensors        ├── JSON schemas
  ├── actions        └── File import/export
  ├── automaton
  └── runner/history
               │
         PWA / Capacitor Android
```

Der UI-Layer darf nie die Wahrheit für Spielregeln darstellen. Die Core Engine ist frameworkunabhängig, Headless-Runner und E2E-Runner nutzen **dieselbe Engine**. Renderer animiert Zustandsübergänge, erzeugt sie aber nicht. Der Graph ist eine Darstellungsform des gleichen Automatenmodells wie die Tabelle. Snapshot-IDs und Inhalts-Hashes verhindern falsche Zuordnung von Testresultaten nach Codeänderungen. Native Plattformadapter kapseln Dateiaustausch, App-Lifecycle und Speicherspezifika.

Verbindliche Verzeichnisse und erlaubte Importrichtungen (`core`, `simulation`, `persistence`, `platform`, `i18n`, `state`, `render`, `ui`, `assets`, `app`): ADR-019. Die Box „Domain Core“ entspricht `src/core/` plus `src/simulation/` (Runner/Historie).

Weitere Details: `docs/decisions/`, `docs/specification/game-semantics.md`, `docs/specification/level-and-project-model.md`.
