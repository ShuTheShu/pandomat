# ADR-003: Deterministische Mealy-Automaten als v1-Modell

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Lernende sollen direkt sehen, wie Sensoreingaben zustandsabhängig Aktionen und Folgezustände bestimmen.

## Entscheidung
Nur deterministisches Mealy-Modell in v1, geordnete Aktionen pro Übergang, benannte normale Zustände und ein terminaler Stop-Zustand; genau ein Startzustand.

## Alternativen
Moore/DEA/NEA: didaktisch interessant, aber v1-Editor und Datenmodell unnötig komplex; Blockly: anderes Lernprinzip.

## Konsequenzen
Transitionsvalidierung und Graph/Tabelle-Synchronisation zentral; Erweiterungspunkt für spätere Modelle ohne v1-Funktion.

## Test-/Compliance-Nachweis
Golden-Transitiontests, eindeutige Regelwahl, Stop/Halt und Fehlerzustände.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
