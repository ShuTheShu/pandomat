# ADR-044: Programmhilfe nur beim ersten Mal offen, unter dem Programm, mit X

**Status:** Accepted (26.11.2026; Rückmeldung des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; ändert die Programmhilfe aus ADR-038 und die Akzeptor-Hilfe aus ADR-040)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldung des Projektinhabers zu „Hilfe: So baust du ein Programm“:

- ein X einbauen, damit man sieht, dass man die Hilfe schließen kann
- sie muss nur beim ersten Mal aufgeklappt sein und kann danach eingeklappt bleiben
- sie kann weiter nach unten

Bisher stand die Hilfe über Tabelle und Graph. Sie war in jedem Programm ohne Regel aufgeklappt, also zu Beginn fast jedes Levels. Schließen konnte man sie nur über die Überschrift.

## Entscheidung

- **Nur beim ersten Mal offen:** Die Hilfe öffnet sich weiter nur, solange das Programm keine Regel hat (und nicht in Anleitungs-Leveln). Das geschieht jetzt aber nur, bis sie einmal offen zu sehen war.
  - Das Merkmal `program-help-seen` (für die Akzeptor-Hilfe `acceptor-help-seen`) gilt pro Profil, wie „Einführung gesehen“ (`state/program-help.ts`).
  - Die Akzeptor-Hilfe hat ein eigenes Merkmal, weil ihr Inhalt neu ist. Sie öffnet sich deshalb im ersten Akzeptor-Level einmal von selbst.
  - Danach startet die Hilfe eingeklappt und öffnet sich wie bisher über ihre Überschrift.
  - „Lernpfad zurücksetzen“ setzt beide Merkmale zurück.
- **X:** Die geöffnete Hilfe hat oben rechts einen Knopf mit X („Hilfe zuklappen“, 44 × 44 px).
  - Er liegt neben der Überschrift (`summary`), nicht darin. So gibt es keine verschachtelten Bedienelemente.
  - Der Zustand „offen“ wird von React gesteuert und über `onToggle` mit dem Element `details` abgeglichen.
- **Weiter unten:** Die Hilfe steht unter Tabelle bzw. Graph. Das Programm kommt zuerst.

## Alternativen

- **Merken, sobald man die Hilfe schließt:** verworfen. Ein Kind, das sie offen lässt, sähe sie in jedem neuen Level wieder aufgeklappt. Der Projektinhaber wünscht „nur beim ersten Mal“.
- **Ganz ohne Aufklappen, nur ein Hinweis:** verworfen. Beim ersten Programm erklärt die Hilfe die Begriffe, die die Aufgabe einführt.
- **Merkmal pro Gerät:** verworfen. Jedes Kind (Profil, PD-014) soll die Hilfe einmal sehen.

## Konsequenzen

- Neues Modul `state/program-help.ts`.
- `ProgramHelp` und `AcceptorHelp` nutzen einen gemeinsamen Rahmen `HelpFrame`.
- Neuer Text `help.close`. „Lernpfad zurücksetzen“ nennt die Programmhilfe.

## Test-/Compliance-Nachweis

- `src/ui/program/TransitionTable.test.tsx`:
  - öffnet beim ersten Mal, das X klappt zu, danach bleibt die Hilfe eingeklappt
  - die Akzeptor-Hilfe öffnet einmal für sich
  - Zurücksetzen
- E2E `e2e/guides.spec.ts`:
  - steht unter der Tabelle
  - X klappt zu
  - im nächsten Level eingeklappt, auf Klick offen

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
