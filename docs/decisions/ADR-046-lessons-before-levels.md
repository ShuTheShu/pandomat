# ADR-046: Einführungsseiten vor Leveln mit neuen Begriffen und Bedienelementen

**Status:** Accepted (26.11.2026; Wunsch des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; setzt PD-016 um, ergänzt ADR-035, ADR-041 und ADR-045)  
**Gültig für:** Panda Garden v1

## Kontext

Rückmeldung des Projektinhabers nach ADR-045:

1. In der Vorführung soll am Element stehen, was gerade passiert, nicht nur „Hier!“.
2. Neue Funktionen sollen auf einer eigenen Seite mit eigenem Layout eingeführt werden, nicht direkt im Rätsel. „Das ist ein Lernprogramm und kein Spiel, ein bisschen Theorie tut nicht weh.“
3. Die Vorführung bleibt zusätzlich bestehen.
4. Auch Bedienelemente wie „Zustände umbenennen“ oder die Graph-Ansicht sollen eingeführt werden.

Bisher standen neue Begriffe eingeklappt unter „Neu in diesem Level“ in der Aufgabe. Bedienelemente wurden gar nicht eingeführt.

## Entscheidung

### 1. Eine Einführung pro Level mit Neuem

- Eine Einführung bekommt jedes Level des Lernpfads, das neue Begriffe einführt (`concepts` in `learn-path.json`) oder dessen Akzeptor-Hilfestufe wechselt (PD-012).
- Dazu kommt jedes Level mit einem Eintrag in `src/content/lessons.json`.
- `lessonFor(levelId)` (`state/lessons.ts`) setzt die Seite zusammen:
  - Titel und Einleitung aus `lessons.json`; ohne Eintrag heißt die Seite „Neu in diesem Level“.
  - Abschnitte aus `lessons.json`. Ein Abschnitt hat eine Überschrift, Absätze, die Begriffe, die er erklärt, und optional ein Beispiel und eine Aufgabe „Probier es aus“.
  - Begriffe des Levels, die kein Abschnitt erklärt, stehen vorn unter „Neue Begriffe“.
  - Das Vorher/Nachher einer neuen Akzeptor-Hilfestufe zieht aus der Aufgabe auf die Einführung um.
- Ausführliche Abschnitte gibt es für L04 (erstes Programm), L47 (mehrere Schritte, Zustände anlegen, **Zustände umbenennen**, Rückgängig), L48 (Sensoren, Bedingungen, Schleifen), L01 (Testwelten), L02 (Schrittlimit), L03 („egal“, Debugger) und L49 (Zustandswechsel, **Graph-Ansicht**). Die übrigen Level zeigen ihre Begriffe aus dem Lexikon.

### 2. Eigene Seite mit eigenem Layout

- **Route:** `#/learn/<levelId>/intro` (`area: 'lesson'`), Komponente `ui/learn/LessonPage.tsx`.
- **Aufbau als Lesespalte:**
  - ein Kopf mit „Einführung vor Level n · Kapitel“, Titel, dem folgenden Level und dem Panda
  - nummerierte Abschnitte; Begriffe darin als Definitionskasten wie in einem Buch
  - am Ende „Los geht's: ‹Level›“ und, wo das Level eine Anleitung hat, „Erst die Vorführung ansehen“ (seit ADR-047: drei Wege und der Hinweis auf „Hilfe“; die Zeile „Danach kommt das Level …“ entfällt)
- **Beispiele:** Sie sind der echte Editor (`ProgramPane` mit `example`, ohne Hinweisliste und Programmhilfe) in einem eigenen, nie gespeicherten Speicher (`createLessonExample`).
  - Sie bieten dieselben Sensoren wie das Level.
  - Mehrere Ansichten schaltet „Tabelle“/„Graph“ um.
  - „Beispiel zurücksetzen“ stellt das Beispiel wieder her.
- **„Probier es aus“** prüft am Beispiel, ob die Aufgabe erledigt ist (`core/lesson.ts`, `lessonTaskDone`), und zeigt dann „Geschafft!“.
  - Die Prüfungen der Anleitungen (PD-013) gelten hier ebenso.
  - Neu sind `renamed` (ein Zustand hat einen anderen Namen) und `view` (das Beispiel zeigt diese Ansicht).
- Damit mehrere Tabellen auf einer Seite stehen können, haben Tabellen-IDs und die Startzustand-Gruppe jetzt einen Präfix pro Tabelle (`useId`).

### 3. Wann die Einführung erscheint

- Links in ein Level führen zur Einführung, solange sie nicht gesehen wurde und das Level noch nicht begonnen ist (`levelEntryRoute`, Hook `useLevelEntryHref`). Das gilt für die Pfadkarte, „Weiter mit …“ im Dialog „Super, geschafft!“ und in der Zusammenfassung sowie für die Knobel-Abzweige.
- Gesehen ist sie, sobald sie geöffnet wurde. Das wird pro Profil gespeichert wie die anderen Hilfe-Merker (PD-014).
- Eine direkte Adresse eines Levels öffnet das Level selbst.
- Die Aufgabe des Levels zeigt statt „Neu in diesem Level“ den Knopf „Einführung noch einmal ansehen“ und, bei Leveln mit Anleitung, „Vorführung ansehen“.
- „Level neu beginnen“ und „Lernpfad zurücksetzen“ zeigen die Einführung wieder zuerst.

### 4. Am Element steht der Schritt, nicht „Hier!“

- Der Zeiger am Element trägt den Text des Schritts, in der Vorführung wie in „Was muss ich jetzt tun?“ und den Anleitungen.
- Auf Telefonen reicht er über die Breite des Bildschirms. Auf breiten Bildschirmen steht er neben dem Element, höchstens 360 px breit.
- Zuerst galt das nur für die Vorführung. Der Projektinhaber fand dann in „Blüte ablegen“ (Schritt 2 von 4) noch „Hier!“; seitdem gibt es „Hier!“ nicht mehr. Der Text `guide.here` ist entfernt, und die Erklärung der Hilfe (`guide.intro`) beschreibt den Text am Rahmen.

## Alternativen

- **Einführung als Dialog oder eingeklappter Bereich im Level:** verworfen. Der Projektinhaber wünscht ausdrücklich eine eigene Seite. Ein Dialog lässt keinen Platz für Beispiele.
- **Bilder oder nachgebaute Tabellen statt echter Beispiele:** verworfen. Nachbauten veralten mit jeder Änderung der Oberfläche, und man könnte nichts ausprobieren.
- **Weiterleitung beim Öffnen des Levels statt geänderter Links:** verworfen. Direkte Adressen, Zurück-Knopf und vorhandene Tests würden überraschend umgeleitet.
- **Einführung als eigene Station auf der Pfadkarte:** verworfen. Die Karte würde doppelt so lang, und der Fortschritt zählt Level, keine Seiten.

## Konsequenzen

- **Neu:**
  - `core/lesson.ts`, `content/lessons.json`/`.ts`, `state/lessons.ts`
  - `ui/learn/LessonPage.tsx`, `ui/styles/lesson.css`
  - die Route `lesson` und die Texte `lesson.*`
- **Entfernt:** der eingeklappte Bereich „Neu in diesem Level“ in der Aufgabe und der Text `learn.newConcepts`.
- **Golden-Test `tests/golden/lessons.test.ts`:**
  - Jeder Begriff eines Levels erscheint genau einmal auf seiner Einführung.
  - Beispiele sind gültig, nutzen nur angebotene Sensoren und lösen das Level nicht.
  - Jede Aufgabe ist am Anfang offen und im Beispiel lösbar.
  - Umbenennen und Graph-Ansicht werden eingeführt.
- Die Texte der Einführungen gehören zur Lesbarkeitsprüfung des Lernpfads.
- **E2E:** `levels.spec.ts` geht über die Pfadkarte durch die Einführung, wenn sie erscheint. axe läuft in Firefox nicht mehr (Entscheidung des Projektinhabers, `docs/testing/accessibility-audit.md`). Der gemeinsame Helfer ist `axeViolations` in `e2e/support.ts`.

## Test-/Compliance-Nachweis

- `src/core/lesson.test.ts`: `renamed`, `view` und die übernommenen Programmprüfungen.
- `src/state/lessons.test.ts`: Einführung zuerst, danach direkt; begonnene Level direkt; beide Zurücksetzen; Route; Beispiel mit „Beispiel zurücksetzen“ und den Sensoren des Levels.
- `tests/golden/lessons.test.ts`, `tests/golden/learn-path.test.ts` (Lesbarkeit).
- `e2e/lessons.spec.ts` in allen sechs Projekten:
  - Einführung zuerst, Aufgabe „Probier es aus“, danach das Level
  - beim zweiten Mal direkt ins Level; der Weg zurück über die Aufgabe
  - Umbenennen, Zustand anlegen, Beispiel zurücksetzen
  - Graph umschalten
  - Vorführung mit Schritttext am Zeiger
  - axe (außer Firefox) und kein waagerechter Überlauf, gemessen an der sichtbaren Breite

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
