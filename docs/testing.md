# Teststrategie

## Engine

Vitest Unit- und Integrationstests gegen pure Core; mindestens 90 % Statements/Branches. `fixtures/golden/engine-cases.json` (Aktionen/Sensoren) und `fixtures/golden/automaton-cases.json` (Validierung/Läufe) als maschinenlesbare Soll-Daten für Logik; weitere zufallsbasierte Tests für Wrap, Undo und Serialisierung. Die Golden-Datei wird in diesem Paket nur auf Struktur geprüft, **nicht** gegen eine noch nicht vorhandene Engine.

## Level-Referenztests

Jedes eingebaute Level benötigt einen referenzierten Mealy-Automaten pro Revision. CI führt dieselbe Engine wie die Anwendung **headless** für jede required-Testwelt mit Schrittlimit aus. Ergebnis muss `haltedNormally` und alle Erfolgskriterien erfüllen. Mutations-Negativtests müssen belegen, dass eine absichtlich kaputte Lösung den CI-Lauf scheitern lässt.

## Integration

Graph + Tabelle Sync, Welteditor + Core, Save/Load Roundtrips, Import-Migrationen, Level Duplikat/Readonly, Testwelt-Auswahl und snapshot-basierte Debugger-Positionierung, `(levelId,revision)`-Fortschritt.

## Browser/Android

Playwright E2E auf Desktop und mobilen Viewports (mindestens kleine Android-Handygröße, Tablet, breiter Desktop), echte Interaktion statt statischer Screenshot-Snapshots. Android-Emulator-Smoke inklusive Datenpersistenz/App-Restart. Visuelle Regression für alle vier Panda-Richtungen, konstante Blütengröße, Bonsai/Blüten-Überlagerung, Weltgrößen 8×8/12×12/20×20 und Editor bei vielen Transitionen.

## Qualitätsregeln

Kein Test darf wegen Instabilität stillschweigend deaktiviert werden; zu erwartende Fehlerfälle gehören in Negativtests. Messwerte und genaue Befehle in `docs/development/progress.md` festhalten. Vollständige 28-Punkte-Matrix: `docs/testing/acceptance-matrix.md`.
