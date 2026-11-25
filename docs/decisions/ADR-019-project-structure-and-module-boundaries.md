# ADR-019: Projektstruktur und Modulgrenzen

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
ADR-002 verlangt eine frameworkfreie Core Engine, `AGENTS.md` nennt `core` und `simulation`, `architecture.md` nur Schichten. Ohne festgelegte Verzeichnisse lassen sich weder Modulgrenzen prüfen noch Coding Guidelines formulieren.

## Entscheidung
Ein einzelnes pnpm-Paket (kein Monorepo) mit folgenden Modulen unter `src/`:

| Modul | Inhalt | Darf importieren |
|---|---|---|
| `core/` | Welt, Sensoren, Aktionen, Automatenmodell und -befehle, Validierung, Diagnosen, Grenzen, kanonische Serialisierung | nichts außer `core/` |
| `simulation/` | Schrittfunktion, Laufzustandsautomat, Historie, Level-Checker | `core/` |
| `persistence/` | generierte Schema-Validatoren, Import/Export, Migrationen, Hashing, IndexedDB-Repositories | `core/`, `simulation/` (nur Typen) |
| `platform/` | Web- und Capacitor-Adapter (Dateien, Teilen, Lebenszyklus, Zurück-Taste) hinter Interfaces | `core/` (nur Typen) |
| `i18n/` | Wörterbuch `de.json`, `t()`, Formatierung | `core/` (nur Typen) |
| `state/` | Zustand-Stores, Anwendungsfälle, Undo/Redo, Navigation | `core/`, `simulation/`, `persistence/`, `platform/`, `i18n/`, `content/` |
| `render/` | PixiJS-Weltrenderer, liest nur Snapshots | `core/` (nur Typen), `assets/` |
| `ui/` | React-Komponenten | `state/`, `render/`, `i18n/`, `core/` |
| `assets/` | eigene Produktionsgrafiken mit Provenienz | – |
| `content/` | ausgelieferte Inhalte (eingebaute Level, ab M5) als validierte JSON-Daten | `core/` (nur Typen) |
| `app/` | Einstiegspunkt und Komposition | alles |

`core/` und `simulation/` werden mit einer eigenen `tsconfig.core.json` (`lib: ["ES2022"]`, `types: []`) geprüft, sodass DOM-, Node- und Framework-APIs dort nicht kompilieren. Tests: Unit-Tests als `*.test.ts` neben dem Code, Golden-Adapter in `tests/golden/`, Integration in `tests/integration/`, Architekturtests in `tests/architecture/`, E2E in `e2e/`.

## Alternativen
pnpm-Workspace mit Paketen je Schicht: harte Grenzen, aber mehr Build-Konfiguration ohne Nutzen für ein Ein-App-Projekt. Ungeregelte Ordner: Grenzen erodieren unbemerkt.

## Konsequenzen
Grenzen werden doppelt durchgesetzt: ESLint `no-restricted-imports` je Verzeichnis und ein Architekturtest, der Importe mit der TypeScript-Compiler-API auswertet (keine Zusatzabhängigkeit). Neue Module erfordern eine Ergänzung dieser Tabelle.

## Test-/Compliance-Nachweis
Architekturtest schlägt bei jeder unerlaubten Kante fehl; `tsc -p tsconfig.core.json` läuft in CI.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
