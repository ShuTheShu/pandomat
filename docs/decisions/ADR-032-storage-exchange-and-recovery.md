# ADR-032: Speicherung, Austausch und Wiederherstellung

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Detailentscheidungen innerhalb von PD-004, PD-007, PD-008, ADR-011, ADR-012, ADR-018, ADR-020, ADR-021, ADR-025, ADR-026 und `security-and-recovery.md`, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
M6 macht aus dem In-Memory-Stand von M5 (ADR-031) eine dauerhafte, offlinefähige Anwendung. Die ADRs legen IndexedDB, Schema-Validierung, Austauschformate und Backup fest. Offen waren: Aufteilung der Datenbank, wann gespeichert wird, wie viele Versionen bleiben, wie mit beschädigten Einträgen, Entwürfen und Konflikten umgegangen wird und wie die UI an Dateien kommt.

## Entscheidung
- **Validatoren:** `tools/build-schemas.mjs` erzeugt Ajv-Standalone-Code aus `fixtures/schemas` (nicht in Git). Ajv erzeugt trotz `esm` zwei CommonJS-`require` für Laufzeithilfen; der Generator ersetzt sie durch eingebettete reine Funktionen (Zählung in Codepunkten, tiefer JSON-Vergleich) und bricht ab, wenn `require`, `eval` oder `new Function` übrig bleiben. `date-time` wird per regulärem Ausdruck geprüft, ohne `ajv-formats`.
- **Prüfkette beim Import:** Größe (vor dem Lesen) → Verschachtelungstiefe (Textscan vor `JSON.parse`) → `JSON.parse` → Format → Version/Migration → Schema (JSON-Pointer im Fehler) → Semantik. Backups dürfen 50 MiB groß sein; jede andere erkannte Datei höchstens 5 MiB, auch wenn ein Backup zulässig gewesen wäre.
- **Zwei Prüfstufen:**
  - *Austausch* (Welt, Level, Projekt, Paket): Level müssen fehlerfrei sein, Welten gültig. Automaten in Projekten brauchen nur eine gültige Struktur, weil Überschneidungen und fehlende Regeln zum Arbeitsstand gehören.
  - *Gespeichert* (IndexedDB, Backup): Entwürfe sind erlaubt, also eigene Level mit Levelfehlern; Struktur und Welten müssen stimmen.
  - Level mit Fehlern lassen sich nicht exportieren; der Knopf ist gesperrt und nennt den Grund.
- **Datenbank `panda-garden`, Version 1:**
  - Stores `projects`, `levels` (eigene Level), `references`, `progress` (Schlüssel `[levelId, levelRevision]`), `versions`, `quarantine` und `meta`.
  - Jedes Dokument wird in einer eigenen Transaktion geschrieben.
  - Die erste spätere Datenbankversion muss vor dem Migrieren eine interne Sicherung anlegen. Für Version 1 gibt es nichts zu sichern.
- **Autosave:**
  - Änderungen werden je Dokument eingereiht; eine spätere Änderung desselben Dokuments ersetzt die frühere.
  - Geschrieben wird 1 s nach der letzten Änderung und sofort bei `visibilitychange`/`pagehide`, vor Export und vor dem Update-Neuladen.
  - Fehlgeschlagene Schreibvorgänge bleiben in der Warteschlange und werden wiederholt.
  - Die Kopfzeile zeigt den Status in einer Zeile mit fester Höhe. Ein wechselnder Text darf das Layout nicht verschieben (auf Telefonen trafen Tipps sonst andere Bedienelemente).
- **Persistenter Speicher:** `navigator.storage.persist()` wird nach dem ersten erfolgreichen Speichern einmal angefragt und **nicht abgewartet**. Firefox fragt den Nutzer, und eine unbeantwortete Abfrage blockierte sonst jedes weitere Speichern und den Export (durch einen E2E-Test gefunden).
- **Frühere Versionen:** Für Projekte und eigene Level bleiben die letzten 5 Versionen erhalten. Eine neue Version entsteht beim Speichern, wenn die letzte mindestens 2 Minuten alt ist; so liegen die Versionen nicht nur Sekunden auseinander.
  - Wiederherstellen ersetzt den aktuellen Stand nach Rückfrage.
  - Bei eigenen Leveln behält die Wiederherstellung die aktuelle Revisionsnummer. Weicht die Version in den Erfolgsregeln ab und gibt es Fortschritt, steigt die Revision (Regel aus ADR-031).
- **Quarantäne:**
  - Datensätze, die beim Laden die Prüfung nicht bestehen, werden verschoben, nicht gelöscht.
  - Eigene Level mit der ID eines eingebauten Levels verwendet die App nicht.
  - Die Einstellungen zeigen die Anzahl, bieten das Sichern als `quarantaene.json` und das endgültige Löschen nach Rückfrage.
- **Betriebsarten:**
  - *beschreibbar*.
  - *schreibgeschützt*: Die Datenbank stammt aus einer neueren App-Version. Die Daten werden angezeigt und lassen sich als Backup exportieren; Änderungen werden nicht gespeichert, ein Banner sagt das.
  - *nicht verfügbar*: kein IndexedDB, Arbeit nur im Speicher, mit Banner.
- **Projekte:**
  - Sandbox-Projekte (Welt, Automat, Graph-Layout) und Level-Projekte (Programm zu einem Level, gebunden an `{id, revision}`) mit IDs `project-<UUID>`.
  - Ein Projekt entsteht erst mit der ersten Änderung.
  - Das aktive Sandbox-Projekt steht in `meta`.
  - Ein gelöschtes Projekt löscht keinen Lernfortschritt.
- **Import mit Prüfung:**
  - Jedes Level und Projekt erhält einen Status: *neu*, *identisch*, *anders* oder *eingebaut*.
  - Konflikte stehen standardmäßig auf „Vorhandenes behalten“. „Ersetzen“ erfordert eine ausdrückliche Wahl und eine zweite Rückfrage. Eingebaute Level gehen nur als Kopie.
  - Ersetzt ein Level ein vorhandenes mit anderen Regeln, steigt die Revision über die vorhandene (PD-004).
  - Projekte folgen kopierten Leveln: Ihre Level-ID wird umgeschrieben.
  - Fortschritt wird zusammengeführt; ein Abschluss geht nie verloren.
  - Offene Editoren eines ersetzten Projekts werden neu geladen, damit sie den Import nicht überschreiben.
- **Backup-Schema:** `backup-v1` bekommt das optionale Feld `referenceSolutions` (`{levelId, automaton}`). Ohne dieses Feld würde eine Wiederherstellung die bestätigte Lösbarkeit eigener Level verlieren. Die Änderung ist additiv; vor M6 gab es keine Backups, daher bleibt `schemaVersion` 1.
- **Testergebnisse:** Ergebnisse sind an die semantische kanonische Form des Automaten und die Levelrevision gebunden. Umbenennen und Verschieben machen sie also nicht ungültig (ADR-020). Die Lösbarkeit wird je Level/Referenz zwischengespeichert. Damit ist die Übergangslösung aus ADR-031 abgelöst.
- **Modulgrenzen:** Die UI erreicht `persistence` und `platform` nur über `state/files.ts` (ADR-019). `platform/files.ts` speichert im Web per Blob und Download-Link; der Android-Weg über Teilen-Menü folgt mit M8.

## Alternativen
- **Speichern bei jeder Änderung ohne Debounce:** Das erzeugt viele Transaktionen beim Ziehen im Welteditor.
- **Nur manuelles Speichern:** Datenverlustrisiko (ADR-011).
- **Fehlerhafte Datensätze beim Laden löschen:** stiller Datenverlust; die Quarantäne erhält sie.
- **Konflikte automatisch per Zeitstempel auflösen:** widerspricht „nie still überschreiben“.

## Konsequenzen
- Zwei Tabs schreiben unabhängig; je Dokument gewinnt die letzte Speicherung. Eine tabübergreifende Synchronisation gibt es in v1 nicht.
- `fake-indexeddb` (Apache-2.0, nur Test) für Unit-Tests der Datenbank.

## Test-/Compliance-Nachweis
- Unit: `src/persistence/import.test.ts` (manipulierte Dateien, Migration, Roundtrip), `database.test.ts` (Versionen, Quarantäne, schreibgeschützt, nicht verfügbar), `src/state/persistence.test.ts` (Autosave, Neustart, Projekte), `import-plan.test.ts` (Konflikte, Backup-Roundtrip).
- E2E: `e2e/persistence.spec.ts` (PROG-05, PROG-06, EDIT-05, defekte Dateien) in allen sechs Playwright-Projekten.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
