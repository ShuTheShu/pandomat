# ADR-049: Ausführliche Einführungen mit Bildern und Mini-Welten, Aktionen nach und nach

**Status:** Accepted (26.11.2026; Wünsche des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; setzt PD-019 um, ergänzt ADR-045, ADR-046 und ADR-048)
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldungen des Projektinhabers zu den Einführungen:

- Die erste Einführung soll ausführlicher sein.
  - Erklärt werden die Aktionen, die man am Anfang braucht, und später jede weitere Aktion.
  - Dazu die Welt selbst: Wir steuern einen Panda, er läuft in einem Garten, dort gibt es Blüten.
- Die übrigen Einführungen sollen nicht zu viel voraussetzen.
- Auch die ersten Einführungen sollen kleine Beispiele haben.
- In der ersten Mission braucht man kein Drehen: „Was noch nicht da ist, verwirrt nicht.“
- Einführungen sollen nicht nur Begriffe erklären, sondern immer auch motivieren.

## Entscheidung

### 1. Aktionen nach und nach

- `learn-path.json` führt Aktionen ein (`actions`):
  - L10: „Vorwärts“, „Blüte aufheben“
  - L11: „Blüte ablegen“
  - L12: „Links drehen“, „Rechts drehen“
- `actionsAvailableAt(levelId)` sammelt sie. Sind alle fünf eingeführt, gibt es alle.
- Die Direktsteuerung zeigt nur die angebotenen Knöpfe. Programm-Level (ab L04) bieten ohnehin alle.
- Level außerhalb des Pfads bieten alle Aktionen.
- Ein Golden-Test prüft, dass jede Referenzlösung nur angebotene Aktionen braucht.

### 2. Jede Einführung mit eigenem Text

- Alle 29 Einführungen haben Titel, eine motivierende Einleitung und mindestens einen Abschnitt in `lessons.json`. Die Begriffe stehen in den Abschnitten.
- Neu ist eine Einführung zu L11 („Blüten pflanzen“): Sie bringt keinen neuen Begriff, aber den neuen Knopf „Blüte ablegen“.
- Den Titel „Neu: ‹Begriffe›“ als Ersatz gibt es weiter, braucht aber keine eingebaute Einführung mehr.
- Ein Golden-Test verlangt eigenen Text für jede Einführung.
- „Anleitung“ im Lexikon verweist jetzt auf „Hilfe“ statt auf „Was muss ich jetzt tun?“.

### 3. Bilder

- Ein Abschnitt kann ein Bild haben (`figure`):
  - **`objects`:** Panda, Blüte, Felsen, Bonsai mit den echten Spielgrafiken und je einem Satz.
  - **`controls`:** die Knöpfe der Direktsteuerung, wie sie unter der Welt aussehen, mit Erklärung. Dazu gehören „Fertig“, „Schritt zurück“ und „Neu beginnen“.
  - **`facing`:** der Panda in den vier Blickrichtungen.
- Bilder erklären nur Knöpfe, die das Level anbietet. Das prüft ein Golden-Test.

### 4. Mini-Welten zum Ausprobieren

- Ein Abschnitt kann eine kleine Welt haben (`play`). Darin steuert man den Panda mit genau den Knöpfen des Levels. Es wird nichts gespeichert und es gibt kein Aktionslimit.
- Die Aufgabe „Probier es aus“ prüft Ziele in dieser Welt (`{ type: 'world', all: [...] }`, `worldTaskDone`). Die Ziele sind dieselben Erfolgskriterien wie in Leveln.
- **Golden-Test:**
  - Jede Mini-Welt ist gültig und nutzt nur angebotene Knöpfe.
  - Ihre Aufgabe ist am Anfang offen.
  - Sie ist mit höchstens acht Aktionen lösbar (Breitensuche).
- Mini-Welten gibt es in L10 bis L14. Sie sind bewusst kleiner als das Level und nicht seine Lösung.
- Die Weltfläche ist in Einführungen niedriger (20 rem) und ohne Objektliste.

### 5. Inhalt in Kürze

- **L10 „Willkommen im Garten“:** Garten und Dinge, die zwei ersten Aktionen mit Mini-Welt, „Fertig“/„Schritt zurück“/„Neu beginnen“, wo die Aufgabe steht und dass „Hilfe“ hilft.
- **L11 bis L14:** Ablegen, Drehen und Blickrichtung, Bonsai schieben, Rand. Jede mit Bild und Mini-Welt.
- **Später:**
  - Sensoren zur Seite und zum Bonsai
  - Merkzeichen („wie bei Hänsel und Gretel“)
  - Zählen mit Zuständen
  - Rechte-Hand-Regel
  - Beete als Wörter
  - Akzeptor und Wortende-Regel mit Bedienung der Tabelle
  - Sprache, Ja-Zustände, leeres Wort, Falle, stilles Nein, Gegenbeispiel, Blütenfarben, Alphabet
  - die letzte Hilfestufe

## Alternativen

- **Abbildungen als Bilddateien oder Bildschirmfotos:** verworfen. Sie veralten mit jeder Änderung. Die echten Grafiken und Knöpfe bleiben von selbst richtig.
- **Mini-Welt als Programmbeispiel:** verworfen. In den ersten Leveln gibt es noch kein Programm.
- **Alle Aktionen von Anfang an, nur erklärt:** vom Projektinhaber verworfen.

## Konsequenzen

- **Neu:**
  - `ui/learn/LessonFigures.tsx`
  - `actionsAvailableAt`, `createLessonPlay`, `worldTaskDone`
  - die Typen `LessonFigure`, `LessonPlay`
  - die Texte `lesson.figure.*`, `lesson.playLabel`, `lesson.playRegion`
- `DirectPlay` bekommt `actions` und gibt `ACTION_ICONS` frei.
- Die Pfadkarte hat 29 Buch-Stationen.

## Test-/Compliance-Nachweis

- `tests/golden/learn-path.test.ts`: Aktionen nach und nach, Referenzlösungen nur mit angebotenen Aktionen, Lesbarkeit aller neuen Texte.
- `tests/golden/lessons.test.ts`:
  - eigener Text je Einführung
  - Mini-Welten gültig und lösbar
  - Bilder nur mit angebotenen Knöpfen
- `src/state/lessons.test.ts`: eigene Titel, auch L11.
- **E2E:**
  - L10 zeigt nur zwei Aktionsknöpfe (`levels.spec.ts`)
  - erste Einführung mit Garten, Knöpfen und Mini-Welt, die nichts ins Level überträgt (`lessons.spec.ts`)
  - 29 Buch-Stationen

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
