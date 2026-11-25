# `src/persistence` – Daten und Austausch

- `hash.ts`: Inhalts-Hashes über kanonische Formen (ADR-020).
- `generated/validators.js`: Ajv-Standalone-Validatoren aus `fixtures/schemas`, erzeugt mit `pnpm schemas:build` (ADR-021). Nicht in Git; `typecheck`, `lint`, `test`, `dev` und der E2E-Build erzeugen sie vorher.
- `documents.ts`: Austausch- und Speicherdokumente (Welt, Level, Projekt, Paket, Backup).
- `import.ts`: Prüfkette für Dateien und gespeicherte Datensätze: Größe → Tiefe → `JSON.parse` → Format → Version/Migration → Schema → Semantik. Kein `eval`, kein Teilimport.
- `migrations.ts`: Migrationsschritte je Format (derzeit alle Formate in Version 1).
- `export.ts`: kanonisch sortierte, eingerückte Dateien und Dateinamen `<slug>.<typ>.json`.
- `database.ts`: IndexedDB-Repository (`idb`) mit Versionen, Quarantäne und schreibgeschütztem Modus (ADR-032).

Darf `core/` und Typen aus `simulation/` importieren.
