# ADR-047: Eine Hilfe im Level und drei Wege aus der Einführung

**Status:** Accepted (26.11.2026; Wunsch und Entscheidungen des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; setzt PD-017 um, ergänzt ADR-035, ADR-041, ADR-043, ADR-045 und ADR-046)
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldung des Projektinhabers:

- Es gibt zwei Tipp-Systeme, „Tipp anzeigen“ in der Aufgabe und „Was muss ich jetzt tun?“. Für Lernende ist weder der Unterschied klar noch, wo sie die nächste sinnvolle Hilfe finden.
- Vorschlag: ein Hilfe-Knopf, der fragt, was man braucht, zum Beispiel:
  - „Was muss ich nochmal tun?“ – die Aufgabe in anderen Worten
  - „Gib mir einen Tipp“ – ein Hinweis aus der Vogelperspektive
  - „Ich komme gar nicht weiter“ – genau der nächste Schritt
- Die Einführungsseiten (ADR-046) enthalten Text, der nicht hilft, etwa „Danach kommt das Level …“.
- Die Einführung soll mit drei Wegen enden: Vorführung, Schritt-für-Schritt-Anleitung, gleich selbst probieren. Es soll klar sein, dass man im Level weiter Hilfe bekommt.

Auf Rückfrage hat der Projektinhaber entschieden:

- **„Ich komme gar nicht weiter“** zeigt in Leveln ohne Anleitung den konkretesten Tipp. Es werden keine neuen Anleitungen geschrieben.
- **„Was muss ich nochmal tun?“** bekommt einen eigenen Text für jedes eingebaute Level.
- **Weitere Fragen:** „Warum klappt es nicht?“ nach einem fehlgeschlagenen Test und „Erkläre den Fehler“, wenn ein Fehler vorliegt.

## Entscheidung

### 1. Ein Knopf „Hilfe“ mit Fragen

- Jedes Level hat genau einen Knopf **„Hilfe“**: Programm-, Akzeptor- und Direkt-Level, eingebaut und eigene. Er steht dort, wo bisher „Was muss ich jetzt tun?“ stand:
  - breite Bildschirme: über dem Programm
  - Telefone: über jeder Ansicht
  - Direkt-Level: unter der Aufgabe
- **Wie groß er ist:**
  - In den ersten beiden Leveln des Pfads und den ersten beiden Programm-Leveln steht er groß und mit Erklärung da.
  - Danach ist er klein (wie ADR-045).
- **Geöffnet** fragt die Hilfe „Wobei brauchst du Hilfe?“ und bietet Fragen als Knöpfe an (`core/help.ts`, `helpTopics`). Die Antwort erscheint darunter:

  | Frage | Antwort |
  |---|---|
  | „Was muss ich nochmal tun?“ | Die Aufgabe in anderen, einfacheren Worten (`content/task-retell.json`, für jedes eingebaute Level). Eigene Level zeigen ihren Aufgabentext. |
  | „Gib mir einen Tipp“ | Die gestuften Tipps des Levels, einer nach dem anderen („Noch ein Tipp (n von m)“). |
  | „Ich komme gar nicht weiter“ | Mit Anleitung: der nächste Schritt mit Rahmen und Text am Element, beim Testen der passende Lauf-Hinweis (ADR-043). Ohne Anleitung: der konkreteste, also letzte Tipp. |
  | „Warum klappt es nicht?“ | Nur nach einem fehlgeschlagenen Test des aktuellen Programms: was nicht erfüllt ist (Ziele, falsches Urteil oder Schrittlimit). Dazu der Weg in den Debugger mit Rahmen am Knopf „… debuggen“. |
  | „Erkläre den Fehler“ | Nur bei Fehlern im Programm (mit „Zeigen“) oder bei einem Fehler im letzten Lauf. Er ersetzt dann „Warum klappt es nicht?“. |

- Die Fragen zur Lage („Warum klappt es nicht?“, „Erkläre den Fehler“) stehen vorn und sind farbig abgesetzt. Bei geschlossener Hilfe erscheint die passende Frage als eigener Knopf neben „Hilfe“.
- Eine Frage, die nicht mehr passt (der Fehler ist behoben), wird nicht mehr beantwortet.
- **Sitzung:** `helpOpen` und `helpTopic` ersetzen `guideOpen`.
  - `askHelp(topic)` öffnet die Hilfe.
  - Das erste „Gib mir einen Tipp“ deckt den ersten Tipp auf.
  - „Ich komme gar nicht weiter“ ohne Anleitung deckt alle Tipps bis zum letzten auf.
- **Anleitungs-Level und Vorführung** behalten ihre Schritt-für-Schritt-Karte (PD-013, ADR-045).
- **Erster Besuch im ersten Programm-Level:** Die Einführung (ADR-043) öffnet die Hilfe einmal von selbst mit „Ich komme gar nicht weiter“ und erklärt sie.
- „Tipp anzeigen“ in der Aufgabe entfällt. Die Aufgabe behält „Einführung noch einmal ansehen“ und „Vorführung ansehen“.

### 2. Drei Wege aus der Einführung

- Die Einführung endet mit „Wie möchtest du anfangen?“:
  - **„Erst zuschauen: Vorführung“** – wo das Level eine Anleitung hat
  - **„Schritt für Schritt mit Anleitung“** – öffnet das Level mit „Ich komme gar nicht weiter“; nur bei Anleitungen auf Abruf
  - **„Ich probiere es gleich selbst“**
- Anleitungs-Level bieten statt der letzten beiden „Los geht's mit der Anleitung“ an.
- Levels ohne Anleitung bieten nur „Ich probiere es gleich selbst“ an.
- Darunter steht: Im Level hilft jederzeit der Knopf „Hilfe“.
- Entfernt sind „Danach kommt das Level …“ und die Ersatz-Einleitung „Bevor es losgeht: Das ist neu.“.

## Alternativen

- **Zwei Systeme klarer gestalten:** verworfen. Auch mit besserer Gestaltung bliebe die Frage, welcher Knopf jetzt hilft. Eine Hilfe mit Fragen beantwortet sie selbst.
- **Anleitungen für alle Level schreiben:** vom Projektinhaber verworfen. Der konkreteste Tipp genügt dort.
- **„Was muss ich nochmal tun?“ ohne neue Texte** (die Aufgabe hervorgehoben wiederholen): vom Projektinhaber verworfen. Gleiche Worte helfen dem nicht, der sie nicht verstanden hat.
- **„Zeig es mir“ und „Was bedeutet das?“ als weitere Fragen:** nicht gewählt. Vorführung und Einführung bleiben als Knöpfe in der Aufgabe.

## Konsequenzen

- **Neu:**
  - `core/help.ts`
  - `content/task-retell.json`/`.ts`
  - `ui/learn/HelpPanel.tsx`
  - die Texte `levelHelp.*` und `lesson.exit.*`
- **`GuidePanel`** ist nur noch die Schritt-Ansicht: für Anleitung, Vorführung und eingebettet in „Ich komme gar nicht weiter“.
- **Entfernt:**
  - die Tipp-Knöpfe der Aufgabe
  - `guideOpen`/`setGuideOpen`
  - die Texte `guide.whatNow`, `guide.requestHint`, `guide.intro`, `guide.introClose`, `learn.showFirstHint`, `learn.showHint`, `learn.allHintsShown`, `lesson.forLevel`, `lesson.defaultLead`, `lesson.start`, `lesson.watchDemo`
- Die Hilfe „So baust du ein Programm“ unter dem Programm (ADR-044) bleibt. Sie erklärt die Bedienung, nicht das Level.

## Test-/Compliance-Nachweis

- `src/core/help.test.ts`: welche Fragen wann, in welcher Reihenfolge; „Ich komme gar nicht weiter“ mit und ohne Anleitung.
- `src/state/level-help.test.ts`: öffnen und schließen, erster Tipp, Tipps einzeln, alle Tipps beim Feststecken ohne Anleitung.
- `tests/golden/task-retell.test.ts`: eine Umschreibung für jedes eingebaute Level, keine Kopie der Aufgabe. Die Lesbarkeitsprüfung in `learn-path.test.ts` deckt die Texte mit ab.
- **E2E in allen sechs Projekten:**
  - Tipps einzeln, Aufgabe in anderen Worten, konkretester Tipp (`levels.spec.ts`)
  - „Warum klappt es nicht?“ nach dem Schrittlimit, „Erkläre den Fehler“ bei zwei Regeln für denselben Fall, drei Wege aus der Einführung (`lessons.spec.ts`)
  - Lauf-Hinweise unter „Ich komme gar nicht weiter“ (`guides.spec.ts`)
  - große und kleine Hilfe (`tester-feedback.spec.ts`)

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
