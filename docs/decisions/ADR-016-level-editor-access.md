# ADR-016: Frei zugänglicher Leveleditor als eigener Modus

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Panda Garden dient sowohl dem eigenständigen Lernen als auch dem Erstellen von Unterrichtsaufgaben. Eine Rollen- oder Kontenverwaltung wäre für die Offline-first-Anwendung unnötig komplex.

## Entscheidung
Alle Nutzer können den separaten Modus „Level erstellen“ ohne Freischaltung verwenden. Er umfasst Welt, Metadaten, Erfolgskriterien, Testwelten, Vorschau, Validierung und Dateiimport/-export. Ausgelieferte Level sind schreibgeschützt und nur über „Als eigenes Level kopieren“ bearbeitbar. In normalen Lernansichten bleiben Autorenwerkzeuge verborgen.

## Alternativen
- Nur Lehrkräfte: erfordert Rollenverwaltung und erschwert freies Experimentieren.
- Leveleditor immer sichtbar: überlädt die Lernoberfläche.

## Konsequenzen
- Separate Navigation, Schreibschutzprüfung und Kopierfunktion.
- Gemeinsames Datenmodell für eingebauten und eigenen Inhalt; Herkunft und Revision bleiben nachvollziehbar.
- Alle sichtbaren Testwelten sind im gleichen Debugger ausführbar; Definition und Simulations-Snapshot bleiben getrennt.

## Test-/Compliance-Nachweis
Abnahmefälle EDIT-01 bis EDIT-05 (Web und Android-Emulator).

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
