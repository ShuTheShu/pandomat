# ADR-015: Gezielte Erweiterungspunkte ohne Overengineering

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Sensoren, Weltobjekte oder weitere Automatenarten könnten später folgen, dürfen v1 jedoch nicht verzögern.

## Entscheidung
Kleine registrierbare Interfaces für Sensoren/Aktionen/Topologie und klare Persistenz-Schemata; ausschließlich v1-Funktionen implementieren.

## Alternativen
Vollständige Plugin-Architektur: zu früh; alles fest verdrahten: kostspieliger Umbau.

## Konsequenzen
Änderung einer neuen Sensor-ID erfordert Tests/Schema/i18n, aber nicht Umbau der Rendering-Pipeline.

## Test-/Compliance-Nachweis
Architekturimport-Checks, Golden-Tests und eine ADR bei echter Scope-Erweiterung.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
