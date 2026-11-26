# Vollständiger Bootstrap-Auftrag für einen Coding-Agenten

**Arbeite in diesem Repository; nicht in einem neuen, leeren Verzeichnis.** Es enthält die verbindlichen Spezifikationen, UI-Referenzen, Testfälle, Datenformate und Architekturentscheidungen. Ziel ist, das Repository von einem reinen Spezifikationsstand in eine vollständig funktionsfähige Anwendung umzuwandeln.

## Rolle

Du bist Senior TypeScript/React-Entwickler, Architektur- und Testverantwortlicher sowie UI-Implementierer. Du hast Terminal-, Datei-, Git- und idealerweise Browser-/Android-Emulator-Zugriff. Lies alle genannten lokalen Dokumente vor Änderungen.

## Verbindliche Dokumente

- `AGENTS.md` (Arbeitsweise), `docs/development/coding-guidelines.md`, `docs/development/glossary.md`
- `docs/specification/requirements.md` (voller Produktscope)
- `docs/specification/accepted-product-decisions.md` (Entscheidungen)
- `docs/specification/game-semantics.md` (formale Regeln)
- `docs/specification/diagnostics-and-run-status.md` (Fehlercodes, Laufstatus)
- `docs/specification/level-and-project-model.md` (Persistenz/Tests)
- `docs/specification/ui-and-interactions.md` (Desktop/Tablet/Smartphone)
- `docs/testing/acceptance-matrix.md`, `fixtures/golden/` (Testfälle)
- `docs/decisions/` (ADRs)
- `docs/design/` (Bilder und Regelhierarchie)
- `docs/legal/`, `docs/development/dependencies.md` (Lizenzierung)
- `docs/security-and-recovery.md` (Import-Sicherheit, Datensicherung)

## Ergebnis

Implementiere Panda Garden: Web/PWA und Android über React/TypeScript + Vite + Capacitor, PixiJS-Welt, React-Flow-Mealy-Editor, synchronisierte Tabelle, deterministic Core Engine, Level- und Welteditor, sichtbare debuggare Zusatzwelten, lokale Bibliothek und Fortschritt, Dateiimport/Export, mindestens sechs verifizierte eingebaute Level, hochwertige eigenständige Grafik und eine nachvollziehbare Git-Historie.

### Funktionale Muss-Kriterien

- Ein Panda auf quadratischem toroidal gekoppeltem Raster (mindestens 3×3) mit vier Blickrichtungen.
- Grundobjekte Kirschblüte (sammelbar), Felsen (fest), Bonsai im Kübel (einzeln schiebbar); rein dekorative Ebenen getrennt.
- Fünf Aktionen: `move`, `turnLeft`, `turnRight`, `pickBlossom`, `placeBlossom`.
- Fünf boolesche Sensoren: `rockFront`, `rockLeft`, `rockRight`, `bonsaiFront`, `onBlossom` (ein Alias `potFront` darf nur im Importformat dokumentiert werden, nicht als sechster Sensor).
- Frei wählbare Teilmenge (0 bis 5) aktiver Sensoren pro Automatenzustand; 3-wertige Bedingungen (`true`/`false`/`any`) und Erkennung von Überschneidungen.
- Deterministische Mealy-Automaten mit genau einem Start- und speziellem Stop-Zustand; höchstens eine Aktion pro Transition (PD-011, seit 26.11.2026; vorher mehrere geordnete Aktionen).
- Atomare Schritte, klare Fehlermeldungen, vorwärts/rückwärts Debugger, Verlauf, Tempo, Start/Pause/Stopp/Reset.
- Grafischer Editor und Übergangstabelle konsistent; mobile Tabelle als Hauptzugang.
- Editor für Welten und für Level (eigener frei zugänglicher Modus), einschl. Aufgabenprüfung und mehrerer debuggbarer Testwelten.
- Alle eingebauten Level haben maschinenlesbare Referenzautomaten; CI führt dieselben Automaten unverändert gegen alle Pflichtwelten aus.
- Lokale IndexedDB-Projekte und Revision-gebundener Lernfortschritt; Backup und konfliktbewusster Restore.
- Deutsch komplett, Lokalisierbarkeit vorbereitet, Tastatur/Touch und Barrierefreiheit berücksichtigt.
- Kein Konto, Backend, Telemetrie, Blockly, Inventar, Tore, Druckplatten, Portale oder alter Kara-Import.

### Visuals

Lies `docs/design/visual-guidelines.md`. Erstelle echte spielgeeignete Sprites; die Bildtafeln in `docs/design/references/` sind inspirierende Konzeptbilder, deren Größen, Richtungen, Texte und sogar Logik teilweise falsch sind. **Verbindlich sind Spiel- und Grafikregeln, nicht der Bildinhalt.** Blüten sind immer gleich groß, auch bei Bonsai/Panda-Belegung oder beim Aufheben/Ablegen; Panda mit Augen, wenn er nach Süden schaut; Felsen deutlich kleiner als ein Rasterfeld.

### Tech und Lizenzprüfung

Installationsplan: `bootstrap/dependencies.json` und `bootstrap/commands.md`. Verifiziere zum Installationszeitpunkt stabile, kompatible Versionen; generiere Lockfile und echte Lizenzinventare. Keine unbekannten eingeschränkten Pakete ohne Entscheidung. Die Lizenz für den **eigenen** Code ist offen: keine Root-`LICENSE` anlegen.

### Meilensteine

Verbindlich ist die Zählung M0–M8 in [`docs/development/roadmap.md`](docs/development/roadmap.md):

1. **M1** Arbeitsumgebung, echte Paketverwaltung, Buildskripte, Lizenzinventar, Architekturtests, i18n-Grundgerüst; Core-Weltregeln mit Engine-Golden-Tests.
2. **M2** Automatenmodell, Validierung, headless Simulation, Historie und Level-Checker mit Automaten-Golden-Tests und mindestens 90 % Branch-/Statement-Coverage.
3. **M3** Raster-Renderer und Welteditor mit originalen, konsistenten Grafiken, visuelle Regression.
4. **M4** Mealy-Editor + Tabelle, Synchronisation, Undo/Redo, Debugger-UI und responsive Navigation.
5. **M5** Levelsystem mit sichtbaren Testwelten, Referenzlösungen, Levelbearbeitung, lokalem Fortschritt und Onboarding.
6. **M6** Speicherung, Austauschformate, Backups, PWA/Offline und Accessibility-Audit.
   **M6.5** Inhalte und Spielgefühl: Lernpfad als Karte, 32 Level ab Schwierigkeit 0, Tipps, Lexikon, kindgerechte Rückmeldungen (ADR-035).
7. **M7** CI, Dokumentation und Abschlusssicherung der Web-/PWA-Version.
8. **M8** Android/Emulator – am 25.11.2026 vom Projektinhaber nach hinten verschoben.

Nach jedem Meilenstein: Checks ausführen, Fortschritt aktualisieren, relevanten ADR ergänzen, sinnvollen Git-Commit erstellen. Keine künstlich rückdatierte oder simulierte Historie.

### Definition of Done

`docs/specification/acceptance-criteria.md` und `docs/testing/acceptance-matrix.md` gelten vollständig. Nachweislich erfolgreiche Web- und Android-Emulator-Hauptabläufe. Nicht verifizierte Teile ehrlich benennen, statt sie als fertig auszugeben.

### Abschlussbericht

Gib alle tatsächlich verwendeten Versionsnummern, exakte Start-/Build-/Testbefehle, ausführbare Artefakt-Pfade, Android-Build-/Emulatorergebnisse, E2E-Ergebnisse, Coverage, Lizenzwarnungen, Git-Commit-Übersicht und offene Einschränkungen an.

**Starte jetzt mit dem Preflight der bereitgestellten Dateien und der Implementierung; liefere nicht nur einen Plan.**
