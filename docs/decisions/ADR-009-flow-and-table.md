# ADR-009: React Flow und synchronisierte Übergangstabelle

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Graphische Zustandsdiagramme sind lehrreich, lassen sich auf kleinen Touchscreens aber schwer bearbeiten.

## Entscheidung
React Flow für Graph; eigener zugänglicher Tabelleneditor. Beide bearbeiten eine kanonische, serialisierbare Automatenrepräsentation, keine Konvertierung zwischen separaten Modellen.

## Alternativen
Nur Graph: Mobile-/A11y-Problem. Nur Tabelle: schwächeres Zustandsverständnis.

## Konsequenzen
Konsistente Undo/Redo-Mechanik und Validierungsanzeige; keine React Flow Pro-Templates verwenden.

## Test-/Compliance-Nachweis
Bearbeitung in jeder Ansicht reflektiert sich sofort in der anderen; Tastaturbedienung der Tabelle.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
