# ADR-010: Mobile-first mit Tabelle als primärem Programmiereditor

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Auf Handys sind Knoten-/Kantenbearbeitungen mit Präzisionsgesten fehleranfällig.

## Entscheidung
Telefon: Tabelle primär, Graph als alternative zoom-/pan-fähige Ansicht; Welt und Debugger als eigene Bereiche. Tablet quer: Splitscreen; Desktop: parallel.

## Alternativen
Desktop-UI skalieren: unbedienbar; Mobile nur Querformat: unnötige Hürde.

## Konsequenzen
Touch-Ziele, Tastatur, Safe Area, Reduced Motion, 20×20-Pan/Zoom und Screenreader von Beginn an testen.

## Test-/Compliance-Nachweis
E2E in Handysize und Tablet, Android Emulator Rotation/Keyboard/Back.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
