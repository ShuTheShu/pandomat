# ADR-037: Eine Aktion pro Regel und eindeutige Aufgaben

**Status:** Accepted (26.11.2026; Vorgaben des Projektinhabers vom 26.11.2026, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-003, ADR-007 und ADR-035, führt PD-011 ein)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldungen des Projektinhabers zum Release-Kandidaten `1.0.0-rc.1`:

1. Im Level „Einmal rundherum“ war unklar, welche Felder der Panda betreten soll: nur die eigene Reihe oder auch die Felder darüber und darunter. Gewünscht: Eindeutigkeit der Aufgabenstellung prüfen, und zwar für alle Level.
2. „Es wäre interessanter, wenn an jeder Kante nur genau eine Aktion stehen kann. Das entschlackt auch die UI.“

Details hat der Projektinhaber dem Coding-Agenten überlassen („triff sinnvolle Entscheidungen“).

## Entscheidung

### Eine Aktion pro Regel (PD-011)

- Eine Regel (Transition) hat **höchstens eine Aktion**. „Keine Aktion“ bleibt erlaubt. Ohne sie bräuchte jede Regel nach `STOP` eine Aktion, und Level mit Ziel `pandaFacing` würden unnötig schwer.
- Das passt zum Mealy-Modell: Jeder Übergang gibt ein Ausgabesymbol aus. Mehrere Aktionen nacheinander brauchen jetzt eine **Kette von Zuständen**. So lernen die Kinder früh, dass Zustände den Fortschritt einer Aufgabe festhalten.
- Das Dateiformat bleibt unverändert, auch die Schemaversion (`actions` ist weiter eine Liste):
  - Format-Grenze `actionsPerTransitionFileMax` = 20, geprüft in Schema und Phase 1.
  - Ältere Projekte, Level-Lösungen und Backups lassen sich deshalb weiter importieren und öffnen.
- Die Validierung meldet mehr als eine Aktion als **Fehler** `MULTIPLE_ACTIONS` (Phase 2). Ein solches Programm startet nicht.
- Der Editor zeigt die Aktionen einer solchen Regel an und bietet **„In Einzelschritte aufteilen“** an (`splitActions`):
  - Die Regel behält ihre Bedingung und ihre erste Aktion.
  - Jede weitere Aktion bekommt einen Hilfszustand ohne Sensoren mit einer bedingungslosen Regel. Die letzte führt zum ursprünglichen Ziel.
  - Hilfszustände heißen „‹Zustand› · Schritt n“ und liegen im Graphen zwischen Quelle und Ziel.
  - Die Aufteilung ist rückgängig zu machen.
  - Unterschied zum alten Verhalten: Jede Aktion ist jetzt ein eigener Schritt. Schlägt eine spätere Aktion fehl, bleiben die früheren Schritte erhalten.
- Tabelle und Detailbereich des Graphen haben statt der Aktionsliste mit Umsortieren **ein Auswahlfeld** („keine Aktion“ oder eine der fünf Aktionen). Die Graph-Kanten zeigen weiter „Bedingung → Aktion“.
- Die Engine (`applyActions`, ADR-007) bleibt unverändert. Ein Schritt ist weiterhin atomar, nur besteht er jetzt aus höchstens einer Aktion.
- **Direkt-Level:** Die gesteuerte Aktionsfolge wird zu einem Automaten mit einem Zustand pro Aktion (`actionSequenceAutomaton`).
  - Dadurch gilt jetzt Schritte = Aktionen, und das Aktionslimit eines Direkt-Levels ist zugleich sein Schrittlimit.
  - Folgen mit mehr als 50 Aktionen (Zustandsgrenze, PD-007) bestätigen die Lösbarkeit eines eigenen Levels nicht.

### Eindeutige Aufgaben (Prüfung aller 32 Level)

Jedes Level wurde mit Text, Welten und Zielen gegeneinander gelesen. Gefunden und geändert:

| Level | Befund | Änderung | Revision |
|---|---|---|---|
| L24 „Einmal rundherum“ | Unklar, welche Felder gemeint sind. Außerdem bestand sofortiges Anhalten alle Ziele, weil keine Blüte im Garten lag. | Gang zwischen zwei Felsenreihen. Eine Blüte im Gang muss eingesammelt werden. Dritte Testwelt, in der die Blüte direkt neben dem Start liegt. Text und Tipps neu. | 1 → 2 |
| L23 „Hin und her“ | Der Text spricht von einem „Gang“, oben und unten war aber freies Feld. | Felsenreihen oben und unten, Text nennt sie. | 1 → 2 |
| L03 „Mehrere Blüten“ | „Halte vor dem Felsen an“ wurde nicht geprüft. Wer auf der letzten Blüte anhielt, bestand trotzdem. | Ziel „Panda direkt vor dem Felsen“ ergänzt, Text: „direkt vor dem Felsen“. | 1 → 2 |
| L11 „Blüten pflanzen“ | „zwei Felder vor dir steht ein Felsen“ ließ offen, ob zwei oder drei Felder gemeint sind. | Neu formuliert: „Vor dir liegen zwei freie Felder, dahinter steht wieder ein Felsen.“ | bleibt |
| L06, L08 | „dort“ war nicht eindeutig. | Das Zielfeld wird ausdrücklich genannt. | bleibt |

Wegen PD-011 neu geschrieben:

- Texte und Tipps von L15, L16, L17, L20, L21, L22, L07, L23, L24, L27, L29 und L31.
- Das Lexikon (Aktionsfolge, Regel) und die Einleitung von Kapitel 7.

Alle Referenzautomaten haben jetzt höchstens eine Aktion pro Regel und bestehen mit der echten Engine.

**Regel für Revisionen eingebauter Level:**

- Ändern sich Welten, Ziele, Schrittlimits oder der Modus, bekommt das Level eine neue Revision. Neu ist dann „Neue Version verfügbar – erneut lösen“ (PD-004).
- Reine Text- und Tipp-Änderungen behalten die Revision. Ein bestätigter Abschluss bleibt erhalten, auch wenn er mit mehreren Aktionen pro Regel erreicht wurde.

## Alternativen

- **Genau eine Aktion (ohne „keine Aktion“):** wäre näher an „genau eine Aktion pro Kante“. Verworfen: Halteregeln und Zustandswechsel ohne Bewegung müssten eine künstliche Aktion ausführen und würden Ziele wie `pandaFacing` verfälschen.
- **Schema auf `maxItems: 1` und Migration, die beim Import aufteilt:** Verworfen. Eine stille Umstrukturierung widerspricht „keine automatische Umstrukturierung“ (`game-semantics.md` §5). Außerdem würden sich Hashes und Schrittzahlen ohne Zutun der Lernenden ändern. Die sichtbare Ein-Klick-Aufteilung ist nachvollziehbar und rückgängig zu machen.
- **Feld `action` statt `actions[]`:** Verworfen, weil das Format dafür eine neue Schemaversion mit Migration bräuchte, ohne fachlichen Gewinn.

## Konsequenzen

- `LIMITS.actionsPerTransitionMax` = 1, neu `actionsPerTransitionFileMax` = 20 (Schema).
- Neuer Diagnosecode `MULTIPLE_ACTIONS` mit i18n-Texten.
- Neue Editorbefehle: `setAction`, `splitActions`. Entfallen: `appendAction`, `removeAction`, `moveAction`.
- Golden-Fälle mit mehreren Aktionen in `automaton-cases.json` angepasst:
  - `RUN-NO-RESENSE` ist jetzt `RUN-SENSE-EACH-STEP`.
  - `RUN-ACTION-ERROR-ROLLBACK` verwirft nur den fehlschlagenden Schritt.
  - Neu ist `VAL-MULTIPLE-ACTIONS`.
- `engine-cases.json` prüft weiter die atomare Aktionsfolge der Engine-API (`applyActions`).
- Programme in Lernprojekten mit mehreren Aktionen zeigen den Fehler und die Aufteilen-Schaltfläche.

## Test-/Compliance-Nachweis

- `src/core/automaton-commands.test.ts`: Einzelaktion, Aufteilen, Zustandsgrenze, Eigenschaftstest.
- `src/state/sandbox.test.ts`: Aufteilen im Store mit Undo.
- `tests/golden/automaton-cases.test.ts` mit `VAL-MULTIPLE-ACTIONS`.
- `tests/golden/reference-levels.test.ts`: alle 32 Referenzautomaten.
- `tests/golden/level-descriptions.test.ts`: L03, L11, L23 und L24 gegen alle Testwelten.
- `python tools/validate_bundle.py`.
- E2E-Tests mit dem Auswahlfeld „Aktion von Regel n“.

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
