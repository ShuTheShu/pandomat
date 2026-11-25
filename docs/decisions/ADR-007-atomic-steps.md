# ADR-007: Atomare Simulationsschritte und Fehlermodelle

**Status:** Accepted (Produkt-/Architekturentscheidung, nicht Implementierungsnachweis)  
**Gültig für:** Panda Garden v1

## Kontext
Eine Transition kann mehrere Aktionen enthalten. Partielle Ausführung bei einem Fehler wäre schwer nachzuvollziehen und rückgängig zu machen.

## Entscheidung
Sensoren aus Snapshot lesen; Aktionen in Arbeitskopie sequentiell ausführen; bei Fehler komplette Transition zurückrollen. Erfolg übernimmt Welt/Folgezustand als einen logischen Schritt. Fehler, Stop, manuelles Stoppen und Schrittlimit sind getrennte Status.

## Alternativen
Partielle Transition: fehleranfällige UI; Sensoren zwischen Aktionen erneut lesen: untergräbt Mealy-Regelmodell.

## Konsequenzen
Snapshot-Historie und atomare Testläufe; Renderer und Animationen besitzen keinen Einfluss auf Core.

## Test-/Compliance-Nachweis
Dritte Aktion schlägt fehl → Welt/Zustand unverändert; fehlender Übergang/Limit/Stop differenzieren.

## Ablösung
Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
