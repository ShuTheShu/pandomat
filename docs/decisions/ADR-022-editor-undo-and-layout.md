# ADR-022: Editor-Dokumente, Undo/Redo und Graph-Layout

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Graph und Tabelle bearbeiten ein Modell (ADR-009), Undo/Redo ist für Welt-, Automaten- und Leveleditor gefordert und muss vom Rückwärts-Debugging getrennt sein. Das Schema bot keinen Platz für Knotenpositionen.

## Entscheidung
- Bearbeitbare Daten sind unveränderliche Dokumente (Welt, Automat, Level, Projekt). Änderungen erfolgen über reine Befehlsfunktionen in `core` (`(doc, args) => Result<doc, Diagnostic[]>`); Graph und Tabelle rufen dieselben Befehle auf.
- Undo/Redo speichert frühere Dokumentversionen je geöffnetem Dokument (strukturelles Teilen), höchstens 100 Einträge (PD-007). Fortlaufende Gesten (Ziehen, Tippen) werden zu einem Eintrag zusammengefasst. Die Historie wird nicht persistiert und ist unabhängig von der Simulationshistorie.
- Knotenpositionen liegen im Projekt unter `editor.graph.nodes` (ganzzahlige `x`, `y` je Zustands-ID und für `STOP`). Layoutänderungen sind undo-fähig, ändern aber nicht den `automatonHash` (ADR-020). Fehlen Positionen, berechnet der Editor ein deterministisches Layout ohne Layout-Bibliothek (seit ADR-039 schichtweise vom Startzustand aus statt eines festen Rasters).
- Referenzautomaten und Leveldateien enthalten kein Layout.

## Alternativen
Command-Pattern mit inversen Operationen: fehleranfällig. Layout im Automaten: jede Knotenverschiebung würde Testergebnisse invalidieren.

## Konsequenzen
Projektschema erhält den optionalen Abschnitt `editor`. Autosave speichert nur validierbare Dokumente (UI-Spezifikation).

## Test-/Compliance-Nachweis
Gleiche Befehlsfolge über Graph und Tabelle ergibt identische kanonische Dokumente; Undo/Redo-Roundtrip; Layoutänderung lässt Testergebnisse gültig.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
