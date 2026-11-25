# ADR-006: Kirschblüten ohne Inventar

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Das Lernmodell soll ohne verdeckte Ressourcenbedingungen die fünf klassischen Handlungen vermitteln.

## Entscheidung
`placeBlossom` erzeugt eine Blüte ohne Inventarkosten; `pickBlossom` entfernt vorhandene Blüte ohne Bestand; höchstens eine Blüte pro Feld.

## Alternativen
Begrenztes oder Ein-Objekt-Inventar: realistischer, aber weicht vom gewählten v1-Modell ab.

## Konsequenzen
Keine Inventaranzeige, kein Inventarsensor; später optional modellierbar. Aufnehmen/Ablegen auf ungültigen Feldern meldet klaren Fehler.

## Test-/Compliance-Nachweis
Wiederholtes Ablegen auf unterschiedlichen Feldern, Double-place-Fehler, Pick-ohne-Blüte und Rollback.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
