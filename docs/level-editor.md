# Level-Editor und Testwelt-Konzept

**Zugriff:** Eigener Modus `Level erstellen`, für alle Nutzer ohne Login. Hauptnavigation trennt Lernen, Sandbox und Level erstellen. Eingebaute Level schreibgeschützt; `Als eigenes Level kopieren` mit neuer ID.

## Bereiche

1. **Welt:** Raster und Grundobjekte/ Dekoration, Position/Blickrichtung, Undo/Redo.
2. **Aufgabe:** Titel, Beschreibung, Schwierigkeit, Hinweise, maxSteps, vordefinierte Zielbedingungen.
3. **Testwelten:** dieselben Regeln wie Hauptwelt; neue Welt anlegen/duplizieren; jede sichtbar, selektierbar, voll debuggbar.
4. **Playtest:** Ein gemeinsamer Automat wird gegen jede Welt ausgeführt; Warnung für eigene Level ohne Referenzlösung.

Ein Level ist kein UI-Screenshot und kein ausführbares Skript. Verfügbare Erfolgskriterien sind enum-basiert und serialisierbar, kein `eval` und keine importierten Funktionen.

## Test- und Debugger-Lauf

`Alle Welten testen` führt jede Pflichtwelt unabhängig in einem eigenen World-Snapshot mit dem unveränderten Automaten aus. Ergebnis zeigt `pass|fail|error|stepLimitExceeded|cancelled` (Definition: `specification/diagnostics-and-run-status.md` §8), Schritte und die spezifische fehlgeschlagene Bedingung. `Debuggen` öffnet die richtige Welt mit Snapshot/Automat und Einzelschritt-/Rückwärtssteuerung. Simulation ändert nie die Autorendaten.

## Export und Referenzlösung

`.pglevel.json` speichert Aufgaben/Tests. `.pgpack.json` fasst Level zusammen. Lernfortschritt und Schülerprogramme sind *nicht* in Levelpaketen. Eingebaute Level müssen im Repo per Referenzautomat in CI validiert sein; eigene ohne Referenz zeigen transparent `Lösbarkeit nicht bestätigt`.
