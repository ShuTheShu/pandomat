# ADR-028: Simulationshistorie mit Checkpoints und deterministischem Replay

**Status:** Accepted (25.11.2026; vom Projektinhaber delegiert und freigegeben – Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Der Debugger muss bis Schritt 0 exakt rückwärts gehen (game-semantics §7), Läufe können bis 100 000 Schritte dauern (PD-005/PD-007). Vollständige Welt-Snapshots je Schritt können bei vielen Blüten mehrere hundert MB belegen.

## Entscheidung
- Für **jeden** Schritt wird ein kleiner Eintrag gespeichert: Schrittindex, Zustand vorher/nachher, Transition-ID, gelesene Sensorwerte, ausgeführte Aktionen.
- Vollständige unveränderliche Snapshots (Welt, Zustand, Schritt, Status) werden bei Schritt 0 und danach alle 100 Schritte als Checkpoint gehalten, zusätzlich ein LRU-Cache der zuletzt besuchten 256 Snapshots.
- Rückwärtsschritt/Sprung: nächstliegenden Checkpoint ≤ Ziel laden und deterministisch mit dem unveränderten Automatensnapshot bis zum Ziel neu berechnen.
- Historie, Checkpoints und Cache liegen in `simulation/` und sind frameworkfrei.

## Alternativen
Vollständiger Snapshot je Schritt: einfach, aber Speicherrisiko auf Android. Inverse Operationen: fehleranfällig (z. B. Bonsai-Schieben über Ränder).

## Konsequenzen
Rückwärtsschritte sind exakt, weil die Engine deterministisch ist; die Laufzeit eines Sprungs ist durch 100 Replay-Schritte begrenzt.

## Test-/Compliance-Nachweis
Property-Test: Für zufällige Programme und Welten ist der rekonstruierte Snapshot jedes Schritts kanonisch gleich dem vorwärts berechneten; Speichertest mit 100 000 Schritten auf 20×20.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
