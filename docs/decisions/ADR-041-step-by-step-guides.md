# ADR-041: Schritt-für-Schritt-Anleitungen und „Was muss ich jetzt tun?“

**Status:** Accepted (26.11.2026; Rückmeldung des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-035 und ADR-038, setzt PD-013 um)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldung des Projektinhabers: Die ersten Aufgaben mit Zuständen sind für Kinder noch schwierig. Er wünscht:

- eine Schritt-für-Schritt-Anleitung, die zeigt, wo man jetzt klicken muss
- danach eine ähnliche Aufgabe zum selbst Lösen
- in den ersten Aufgaben einen Knopf „Was muss ich jetzt tun?“ mit eigenen Anweisungen und visuellen Hilfen

## Entscheidung

- **Daten:** Ein Level kann `guide: { mode, steps[] }` haben (`core/guide.ts`). Ein Schritt hat drei Teile:
  - einen Text; `{state0}`, `{state1}` … werden durch die aktuellen Zustandsnamen ersetzt
  - ein Ziel-Element (`target`): Zustände und Regeln werden über ihre Position angesprochen
  - eine Prüfung (`done`), zum Beispiel `stateCount`, `sensors`, `condition`, `action`, `target`, `passed` oder `confirm` für reine Info-Schritte
- **Fortschritt:** Der aktuelle Schritt ist der erste, der noch nicht erledigt ist (`currentGuideStep`). Die Anleitung folgt damit dem, was die Lernenden wirklich tun. Macht jemand etwas rückgängig, geht sie zurück. Gespeichert werden nur bestätigte Info-Schritte, und auch nur in der Sitzung.
- **Modi:**
  - `tutorial`: Die Karte „Anleitung: Schritt für Schritt“ ist immer sichtbar, mit Fortschritt und „Weiter“ für Info-Schritte.
  - `onRequest`: Der Knopf „Was muss ich jetzt tun?“ öffnet nur den nächsten Schritt.
- **Visuelle Hilfe:** Bedienelemente tragen `data-guide`-Schlüssel. Ein Rahmen mit „Hier!“ liegt als eigene Ebene über dem Element und folgt beim Scrollen. Die Steuerelemente selbst verändert er nicht. Der Rahmen ist dekorativ (`aria-hidden`), denn der Schritt steht als Text mit `aria-live` da. Bei reduzierter Bewegung pulsiert er nicht.
- **Ort der Karte:**
  - breite Bildschirme: oben in der Programmspalte, beim Scrollen haftend
  - Telefone: über jeder Ansicht, ebenfalls haftend
  - Liegt das Element in einer anderen Ansicht, zeigt die Karte „Zur Tabelle“, „Zur Aufgabe“ oder „Zum Debugger“.
- Ein Anleitungs-Level öffnet die allgemeine Programmhilfe nicht von selbst, damit nur eine Anleitung spricht.
- **Inhalte:**
  - L47 „Anleitung: Zwei Schritte“ vor L15
  - L48 „Anleitung: Bis zum Felsen“ vor L01
  - L49 „Anleitung: Erst Blüte, dann Felsen“ vor L08
  - „Was muss ich jetzt tun?“ in L04, L05, L15, L16, L01, L02 und L08
  - Die Begriffe „Aktionsfolge“, „Sensor“, „Bedingung“, „Schleife“ und „Zustandswechsel“ werden jetzt in den Anleitungen eingeführt.

## Alternativen

- **Geführte Tour als Popover-Kette über der ganzen App:** verworfen. Sie verdeckt die Bedienelemente und lässt sich mit Tastatur und Screenreader schwer bedienen. Außerdem passt sie nicht dazu, dass die Lernenden eigene Wege gehen.
- **Schritte nach Klicks zählen:** verworfen. Die Prüfung am Programm ist robuster, auch bei Rückgängig und anderen Wegen.
- **Anleitung als Teil der Tipps:** verworfen. Tipps verraten Lösungsideen; die Anleitung zeigt die Bedienung.

## Konsequenzen

- Neue Module: `core/guide.ts`, `ui/learn/GuidePanel.tsx`, `ui/styles/guide.css`.
- Das Level-Schema hat das optionale Feld `guide` (Schemaversion 1).
- Die Lesbarkeitstests prüfen auch die Texte der Anleitungen.

## Test-/Compliance-Nachweis

- `tests/golden/level-guides.test.ts`: Jede Anleitung wird mit den echten Editor-Befehlen befolgt.
  - Jeder Schritt ist danach erledigt.
  - Am Ende ist das Level abgeschlossen.
  - Auf jedes Anleitungs-Level folgt ein Level mit „Was muss ich jetzt tun?“.
- E2E `e2e/acceptors.spec.ts`: die Anleitung L47 Klick für Klick bis „Geschafft!“, „Was muss ich jetzt tun?“ in L15, axe.

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
