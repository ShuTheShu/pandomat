# UI- und Interaktionsspezifikation

## Informationsarchitektur

Navigation: **Lernen** (eingebaute/eigene Level), **Sandbox** (freie Welt + Automat), **Level erstellen** (für alle), **Projekte**, **Einstellungen/Hilfe**. Beim Lernen haben `Welt`, `Automat (Grafisch)`, `Übergangstabelle`, `Simulation & Debugger` klar erreichbare Ansichten. Kein Blockly-Modus.

## Desktop (breit)

Obere Leiste: Projekt/Level, Aktionen Speichern/Import/Export/Hilfe. Links: Projekt-/Levelnavigation und ggf. Objektpalette. Mitte: Spielwelt mit Zoom-/Pan-Optionen. Rechts: Grapheneditor; darunter oder umschaltbar Übergangstabelle. Unten: Debugger als am unteren Rand haftende Leiste mit Transportsteuerung, Schrittinformationen, aktuellem Zustand und Sensorwerten; Welt, Automat und Debugger sind gleichzeitig bedienbar, ohne zu scrollen (ADR-038). Das Mausrad scrollt die Seite auch über Welt und Graph; Zoom mit Strg/⌘ + Mausrad, Pinch oder Schaltflächen. Aufteilung darf verändert werden, aber keine essentielle Funktion hinter Hover verbergen.

## Tablet

Querformat: Welt links, Automateneditor rechts, Debugger als aufklappbarer Bereich. Hochformat: klare Tabs und Split-Panels bei ausreichender Breite. Touchgesten dürfen nicht mit Scrollen/Drag-and-drop kollidieren. Orientierung wechseln ohne Datenverlust.

## Smartphone

Welt/Programm/Debugger als eigenständige Hauptansichten; **Übergangstabelle zuerst**. Zustandsgraph erreichbar mit Pinch-Zoom und Pan, aber keine Pflicht zur feinen Kantenmanipulation. Dialoge und Eingaben müssen bei Bildschirmtastatur nutzbar bleiben. Das 20×20-Feld kann skaliert und verschoben werden; Zoom-Reset und Gesamtansicht über explizite Steuerung. Touchflächen gemäß barrierearmen Mobile-Prinzipien ausreichend groß dimensionieren.

## Zustandsmodell für UI

- Editor-Änderungen und automatisches Speichern erst auf validierbaren Modelldaten.
- Aktive Simulation mit immutable Welt-/Automatensnapshot; Editieraktionen beenden/invalidieren den Lauf transparent.
- Wechsel zwischen Testwelten verwirft nicht das Programm, aber startet einen neuen World-Snapshot.
- Ergebnisse aller Welten zeigen Status und `Debuggen`-Einstieg. Keine versteckten Tests in v1.
- Fehlerstatus getrennt von manuellem Stopp und normalem Programmende.
- Undo/Redo im Editor getrennt vom Rückwärts-Debugging.

## Interaktive Grundabläufe

1. Level starten → Welt ansehen → Grafischen Automaten oder Tabelle öffnen → Sensoren je Zustand wählen → Transition bearbeiten → Testlauf → Weltdebugger → mehrere Testwelten → Erfolg lokal speichern.
2. Sandbox → Welt editieren → Automat erstellen → Pause/Einzelschritt/Rückwärts → Projekt lokal speichern/exportieren.
3. Level erstellen → Welt gestalten → Aufgabe/Erfolgskriterien definieren → weitere Testwelten anlegen → mit derselben Automatenlösung ausprobieren → speichern/exportieren → Wiedereinstieg ohne Rollenprüfung.
4. Mitgeliefertes Level öffnen → `Als eigenes Level kopieren` → Original bleibt unverändert.

## Stil, Animation und Verbindlichkeit

Soft-Flat-/Storybook-UI mit klarem Kontrast, zentralen Design-Tokens und eigenen Assets. Aktive Transition **nicht nur farblich** markieren. Deutsche Fehlermeldungen erklären betroffene Aktion/Koordinaten. Bewegungen und Drehungen dürfen weich animiert sein, aber Schritte sind logisch diskret. Blüten bleiben konstant groß; Panda-Süd-Sprite hat erkennbare Augen. Siehe [`../design/visual-guidelines.md`](../design/visual-guidelines.md).

## Barrierefreiheit

Keyboard-Bedienung aller Tabellen-Aktionen und kontextueller Eingaben. Graphalternativen über Tabelle. Sichtbare Fokus-Indikatoren, gute Kontraste, reduzierte Animation, Screenreader-Texte für Weltkoordinaten und Status, kein reines Rot/Grün als Statusunterscheidung. Vollständige App-Nutzung ohne präzise Drag-Geste durch entsprechende Schaltflächen und Tabellenbedienung ermöglichen.
