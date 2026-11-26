# ADR-043: Einführung über „Was muss ich jetzt tun?“, Hilfe beim Testen und „Level neu beginnen“

**Status:** Accepted (26.11.2026; Rückmeldung des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; ändert die Einführung aus ADR-035 und ergänzt ADR-041 und ADR-042, setzt PD-009 und PD-013 in der geänderten Fassung um)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldung des Projektinhabers zu L04 „Blüte ablegen“:

- Die Einführung („Einführung in zwei Schritten“) hilft dort nur begrenzt, „Was muss ich jetzt tun?“ dagegen sehr. Beides braucht es nicht. Man muss nur deutlich sehen, wie „Was muss ich jetzt tun?“ funktioniert.
- „Was muss ich jetzt tun?“ soll auch zeigen, wie man testet, gerade wenn schon ein Testlauf läuft. Das funktionierte nicht. Wenn möglich auch, wie man debuggt.
- Später kam dazu: „Ich würde gerne das aktuelle Level und dessen Hilfen zurücksetzen können.“

Ursache des Fehlers beim laufenden Test:

- Während eines Tests ersetzt „Pause“ bzw. „Fortsetzen“ den Knopf „… testen“. Der Schritt „Klicke auf … testen“ hatte deshalb kein Ziel, also keinen Rahmen.
- Änderte man das Programm während eines Tests, wurde der Lauf veraltet (`stale`) und angehalten. Unter der Welt stand dann „Fortsetzen“. Ein veralteter Lauf kann aber nicht weiterlaufen (`start` lässt ihn unverändert). Der Knopf tat nichts, und „… testen“ fehlte.

## Entscheidung

### Einführung = „Was muss ich jetzt tun?“ öffnet sich von selbst

- Die eigene Einführungskarte (`OnboardingGuide`, zwei Häkchen-Schritte) entfällt.
- Solange die Einführung aktiv ist (Merkmal „Einführung gesehen“ nicht gesetzt, PD-009), öffnet sich im ersten Programm-Level die Hilfe „Was muss ich jetzt tun?“ von selbst. Darüber steht eine kurze Erklärung:
  - Hier steht immer der nächste Schritt.
  - Der gelbe Rahmen mit „Hier!“ zeigt, wo man klicken muss.
  - Der nächste Schritt kommt von selbst.
  - Das X schließt die Hilfe, der Knopf holt sie zurück.
- Die Einführung endet, wenn man die Hilfe schließt oder das Level schafft. Im zweiten Fall bleibt die Hilfe in diesem Besuch offen und zeigt „Geschafft!“.
- „Einführung starten“ (Lernpfad, Einstellungen) bleibt und öffnet das erste Programm-Level mit der erklärten Hilfe.
- Neben dem geschlossenen Knopf steht immer: „Weißt du nicht weiter? Dann zeige ich dir den nächsten Schritt.“

### Hilfe beim Testen und Debuggen

- `runHint(guide, index, run)` in `core/guide.ts` ersetzt den aktuellen Schritt, sobald es ums Testen geht:
  - wenn der Schritt `testWorld` oder `step` zeigt oder `ran`/`passed` prüft,
  - oder wenn alle Schritte erledigt sind.
- Bauschritte bleiben unverändert. Ein zu früh gestarteter Test verdeckt nicht, was im Programm noch fehlt.

| Lage | Hinweis | Rahmen auf |
|---|---|---|
| Test läuft | „Der Panda läuft gerade. Schau ihm zu …“ | Welt |
| Test angehalten | „Klicke auf ‚Fortsetzen‘ …“ | „Fortsetzen“ |
| Welt nicht bestanden, Lauf zu Ende | „Klicke unter der Meldung auf ‚… debuggen‘ …“ | „… debuggen“ |
| Welt nicht bestanden, kein Lauf oder angehalten | „Klicke auf ‚Einzelschritt‘ … in der Tabelle ist die Regel markiert …“ | „Einzelschritt“ |
| Alle Schritte erledigt, Level nicht geschafft | „Klicke jetzt auf ‚Alle Welten testen‘“ | „Alle Welten testen“ |

- Die Lage ergibt sich aus dem Lauf des aktuellen Programms (`GuideRunInfo.phase`), dem Ergebnis der gewählten Welt und dem Fortschritt. Ein veralteter Lauf zählt als „kein Lauf“.
- Akzeptor-Level erhalten eigene Texte für „debuggen“ und „Alle Wörter testen“.
- Auf Telefonen führt „Zum Debugger“ bzw. „Zur Aufgabe“ zum Element, wie bei den Bauschritten.
- Neue `data-guide`-Ziele: `world`, `resume`, `debug`, `testAll`. `step` setzt der Debugger jetzt ausdrücklich (`guide`-Eigenschaft statt Ableitung aus der CSS-Klasse).

### Veralteter Lauf unter der Welt

Ist der Lauf veraltet, zeigt die Testleiste wieder „… testen“ statt „Fortsetzen“/„Stopp“. Ein neuer Test startet mit dem aktuellen Programm. Der Debugger zeigt weiter seinen Hinweis „Veraltet …“.

### „Level neu beginnen“

- Der Knopf steht im Kopf jedes Levels und fragt vorher nach.
- `workspace.resetLevel(levelId)` setzt das Level zurück, als wäre es nie geöffnet worden:
  - entfernt das Level-Projekt samt Versionen
  - vergisst den Fortschritt des Levels in allen Revisionen (`progress.forget`, gelöscht auch in der Datenbank)
  - verwirft die Sitzung: Ergebnisse, aufgedeckte Tipps, bestätigte und geöffnete Hilfe, Debugger
- Danach wird sofort gespeichert (`storageController().flush()`), und die Seite baut das Level mit der neuen Sitzung auf.
- Andere Level, die Einführung und alle Einstellungen bleiben. Das zurückgestellte „Fortschritt einzelner Level zurücksetzen“ aus ADR-042 ist damit umgesetzt.

## Alternativen

- **Einführungskarte und Hilfe nebeneinander behalten:** verworfen. Der Projektinhaber hält eine der beiden für überflüssig, und zwei Hilfen an einer Stelle verwirren.
- **Testhinweise als zusätzliche Schritte in `builtin-levels.json`:** verworfen. Laufen, Anhalten und Scheitern hängen vom Lauf ab, nicht vom Programm. Eine feste Schrittfolge kann sie nicht abbilden, und jedes Level bräuchte dieselben Schritte.
- **„Fortsetzen“ für veraltete Läufe neu starten lassen:** verworfen. „Fortsetzen“ würde dann etwas anderes tun, als es sagt. „… testen“ beschreibt den Neustart richtig.
- **Beim Neubeginnen den Abschluss behalten:** verworfen. „Neu beginnen“ soll wie ein unbenutztes Level aussehen; die Rückfrage nennt das ausdrücklich.

## Konsequenzen

- Entfernt: `ui/learn/OnboardingGuide.tsx`, `completedSteps`, `ONBOARDING_STEPS`, Texte `onboarding.*`.
- Neu: `ui/learn/LevelReset.tsx`, `runHint`, `RUN_HINT_TARGETS`, `GuideRunPhase`, `progress.forget`, `workspace.resetLevel`, `resetLevel` in `state/hooks.ts`.
- PD-009 und PD-013 sind entsprechend angepasst.

## Test-/Compliance-Nachweis

- `src/core/guide.test.ts`: Hinweise für jede Lage. Bauschritte bleiben auch bei laufendem Test.
- `src/state/level-reset.test.ts`: Programm, Fortschritt, Tipps und Hilfe eines Levels werden zurückgesetzt, ein anderes Level bleibt unverändert.
- E2E `e2e/guides.spec.ts`:
  - laufender, angehaltener und veralteter Test bis „Alle Welten testen“
  - gescheiterter Test bis „Einzelschritt“
  - „Level neu beginnen“ samt Neuladen
- E2E `e2e/levels.spec.ts`: Die Einführung öffnet die Hilfe mit Erklärung. Schließen beendet sie, auch nach Neuladen.

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
