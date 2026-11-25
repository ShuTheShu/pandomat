# ADR-004: Sensorauswahl pro Zustand

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Ein globaler Fünf-Sensor-Truth-Table würde 32 Zeilen erzwingen, selbst wenn eine Aufgabe nur einen Sensor benötigt.

## Entscheidung
Jeder normale Zustand aktiviert 0–5 der fünf booleschen Sensoren. Nicht aktive Sensoren werden ignoriert; ausgewählte Bedingungen `true|false|any` und Überlappungsvalidierung.

## Alternativen
Alle Sensoren global: unübersichtlich. Frei zusammengesetzte JS-Bedingungen: höhere Komplexität/Sicherheitsproblem.

## Konsequenzen
Tabelleneditor zeigt nur relevante Sensoren; Umkonfiguration erfordert Revalidierung bestehender Transitionen.

## Test-/Compliance-Nachweis
Pro Zustand 0/1/5 Sensoren, 1/2/32 Kombinationen, any-Überlappung und fehlende Transition testen.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
