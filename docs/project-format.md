# Versionierte Austauschformate – Vorschlag v1

Dateiendungen und `format`-Kennungen: `panda-garden-world`, `panda-garden-level`, `panda-garden-project`, `panda-garden-pack`, `panda-garden-backup`. Alle haben `schemaVersion: 1` und müssen mit JSON-Schemas validiert werden.

Welt: `width`, `height`, `topology: 'torus'`, `panda: {x,y,direction}`, Arrays `rocks`, `bonsais`, `blossoms` mit Koordinatenobjekten oder gleichwertigem eindeutig dokumentiertem Schema; Dekoration separat. Mindestgröße 3 × 3.

Automat: `startStateId`, `states[]` mit `id`, `name`, `selectedSensors[]`; `transitions[]` mit `from`, `to`, `conditions`, `actions[]`; eingebauter `stop`-Bezeichner. Prüfe Fremd-IDs, Duplikate und `any`-Werte.

Level: `id`, `revision`, Metadaten, `testCases[]` (Haupttest und zusätzliche), jeweils Welt, `required`, `successCriteria`, `maxSteps`, `visibility:'visible'`.

Projekt: Projektdaten mit eigenem Automat, optionaler Sandbox-Welt oder Level-Verweis; keine Mutation der eingebauten Leveldatei.

Backup: `projects`, `customLevels`, `progress` getrennt. Revisions- und Konfliktbehandlung explizit.

### Versionsverhalten

Import unbekannter Versionen wird mit einer hilfreichen Meldung zurückgewiesen; Migrationspfade erhalten Vorher-/Nachher-Fixtures. Eingehende JSON-Dateien erhalten Größen-/Tiefe-/Anzahlbegrenzungen, bevor teure Umwandlungen stattfinden. Gleiche Level-ID unterschiedlicher Revision nie still überschreiben. Schema-Dateien (`fixtures/schemas/`) sind für die Agentenimplementierung als verbindlicher Startpunkt vorgesehen.
