# Versionierte Austauschformate v1

Dateiendungen und `format`-Kennungen: `panda-garden-world`, `panda-garden-level`, `panda-garden-project`, `panda-garden-pack`, `panda-garden-backup`. Alle haben `schemaVersion: 1` und müssen mit JSON-Schemas validiert werden.

Welt: `width`, `height`, `topology: 'torus'`, `panda: {x,y,direction}`, Arrays `rocks`, `bonsais`, `blossoms` mit Koordinatenobjekten oder gleichwertigem eindeutig dokumentiertem Schema; Dekoration separat. Mindestgröße 3 × 3.

Automat: `startStateId`, `states[]` mit `id`, `name`, `selectedSensors[]`; `transitions[]` mit `id`, `from`, `to`, `conditions`, `actions[]`. Der Stop-Zustand hat die reservierte ID `STOP`, steht nicht in `states[]` und ist nur als `to` zulässig (PD-006). `conditions` nennt jeden ausgewählten Sensor des Quellzustands genau einmal. Prüfe Fremd-IDs, Duplikate und `any`-Werte gemäß [`specification/diagnostics-and-run-status.md`](specification/diagnostics-and-run-status.md).

Level: `id`, `revision`, Metadaten, `testCases[]` (Haupttest und zusätzliche), jeweils Welt, `required`, `successCriteria`, `maxSteps`, `visibility:'visible'`.

Projekt: Projektdaten mit eigenem Automat, optionaler Sandbox-Welt oder Level-Verweis, optional `editor.graph.nodes` (ganzzahlige Knotenpositionen je Zustands-ID und für `STOP`) und `updatedAt`; keine Mutation der eingebauten Leveldatei.

IDs folgen `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`, alle Mengen- und Größengrenzen stehen in PD-007. Kanonische Form und Hashes: ADR-020; Schema-Konventionen und Migrationen: ADR-021.

Backup: `projects`, `customLevels`, `progress` getrennt. Revisions- und Konfliktbehandlung explizit.

### Versionsverhalten

Import unbekannter Versionen wird mit einer hilfreichen Meldung zurückgewiesen; Migrationspfade erhalten Vorher-/Nachher-Fixtures. Eingehende JSON-Dateien erhalten Größen-/Tiefe-/Anzahlbegrenzungen, bevor teure Umwandlungen stattfinden. Gleiche Level-ID unterschiedlicher Revision nie still überschreiben. Schema-Dateien (`fixtures/schemas/`) sind für die Agentenimplementierung als verbindlicher Startpunkt vorgesehen.
