# ADR-005: Toroidale Weltgeometrie

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Die Rasterwelt benötigt eindeutige Randregeln. Eine optisch eingefasste Zen-Garten-Welt kann begrenzte Ränder nahelegen, das gewählte Lernmodell orientiert sich jedoch am klassischen Kara-Verhalten.

## Entscheidung
In Version 1 wird ausschließlich eine toroidale Topologie unterstützt. Bewegungen, alle Richtungs-Sensoren und das Schieben von Bonsais verwenden dieselbe modulo-basierte Koordinatenabbildung. Die Weltgröße beträgt mindestens 3 × 3 Felder. Die Topologie ist Teil des serialisierten Weltmodells und der dokumentierten Semantik.

## Alternativen
- Begrenztes Rechteck: für Einsteiger optisch intuitiver, verändert die Programmsemantik.
- Konfigurierbare Topologie in Version 1: flexibler, erhöht aber die Test- und UI-Komplexität.

## Konsequenzen
- Renderer macht Randübertritte kenntlich; sichtbare Umrandung darf keine Mauer suggerieren.
- Reproduzierbare Wrap-Tests für alle vier Richtungen, Sensoren, Bonsais und Undo/Redo sind verpflichtend.
- Spätere Topologien sind durch eine gekapselte Koordinatenstrategie möglich, gehören aber nicht in Version 1.

## Test-/Compliance-Nachweis
Golden-Fälle `TOR-*`, `SENSOR-*-TORUS`, `PUSH-WRAP` in `fixtures/golden/engine-cases.json`; Abnahmefälle TOR-01 bis TOR-10.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
