# ADR-048: Einführungen auf der Pfadkarte, Lernbuch, Programmhilfe als Frage, „Nochmal allein versuchen“

**Status:** Accepted (26.11.2026; Wünsche des Projektinhabers, Umsetzungsdetails vom Coding-Agenten; setzt PD-018 um, ergänzt ADR-044, ADR-046 und ADR-047)
**Gültig für:** Panda Garden v1

## Kontext

Wünsche des Projektinhabers nach ADR-047:

1. Wer viel Hilfe braucht, soll ermuntert werden, es noch einmal allein zu versuchen. Gemeint sind besonders Vorführung, „Schritt für Schritt mit Anleitung“ oder „Ich komme gar nicht weiter“ mehr als einmal.
2. Die Hilfe unter dem Programm („Hilfe: So baust du ein Programm“) soll eine Frage in „Hilfe“ werden.
3. „Einführung starten“ soll einen passenden Namen bekommen.
4. Einführungen sollen eigene Stationen auf der Pfadkarte sein, etwa mit Buch-Symbol. Man soll sie dort direkt anspringen oder überspringen können.
5. Alle Einführungen zusammen sollen wie ein Buch unter einem eigenen Menüpunkt erscheinen.
6. Ruft man dort eine Einführung auf, stehen unten ihre Aufgaben mit Status.
7. Sind alle Aufgaben einer Einführung erfüllt, wird sie in der Übersicht golden. Knobel-Aufgaben sind dafür nicht nötig, erscheinen aber.

## Entscheidung

### 1. „Nochmal allein versuchen“

- **Was zählt:** Die Sitzung eines Levels zählt starke Hilfe (`strongHelp`). Dazu gehören jeder Start der Vorführung (`watchDemo`) und jedes neue „Ich komme gar nicht weiter“, auch über „Schritt für Schritt mit Anleitung“. Mehrere Klicks auf dieselbe Antwort zählen einmal.
- **Nicht gezählt** wird die Hilfe, die die App beim ersten Besuch von L04 selbst öffnet (ADR-043).
- **Schwelle:** Viel Hilfe heißt `neededMuchHelp`: starke Hilfe mindestens zweimal, alle Tipps des Levels zählen als eine mehr.
- **Was dann erscheint:** Wird ein Level mit viel Hilfe geschafft, ermuntern der Dialog „Super, geschafft!“ und die Zusammenfassung dazu, es noch einmal allein zu versuchen.
- **„Nochmal allein versuchen“** (`retryLevel`) leert das Programm samt Versionen und die Sitzung. Das Level bleibt geschafft.

### 2. „Wie baue ich ein Programm?“

- Die Programmhilfe (ADR-038/044) ist in Leveln die Frage „Wie baue ich ein Programm?“ bzw. „Wie baue ich einen Akzeptor?“. Sie steht in „Hilfe“ als letzte Frage, nicht in Direkt-Leveln.
- Unter dem Programm steht sie nur noch in der Sandbox. Dort öffnet sie sich wie bisher beim ersten Mal.

### 3. Rundgang

- „Einführung starten“ heißt jetzt **„Rundgang: So funktioniert die Hilfe“**. Er öffnet wie bisher das erste Programm-Level mit der erklärten Hilfe.
- So ist er nicht mit den Einführungsseiten zu verwechseln.

### 4. Einführungen auf der Pfadkarte

- Vor jedem Level mit Einführung liegt eine **Buch-Station** auf dem Weg (`layoutPath(path, lessons)`), auch vor Knobel-Leveln im Seitenweg. Sie hat keine Nummer und zählt nicht als Level.
- **Aussehen:** eckig wie ein Buch; ungelesen hell, gelesen blau, golden, wenn alle Aufgaben dazu geschafft sind.
- **Barrierefreier Name:** „Einführung: ‹Titel›, gelesen/noch nicht gelesen“.
- **Die Level-Station** führt jetzt direkt ins Level, die Einführung lässt sich so überspringen.
- **Vorgeschlagen** wird die Einführung, solange sie ungelesen und ihr Level nicht begonnen ist. Sonst ist es wie bisher das Level.
- „Weiter mit …“ nach einem Level führt weiterhin zuerst zur ungelesenen Einführung (ADR-046).
- **Titel:** Einführungen ohne eigenen Text heißen „Neu: ‹Begriffe›“ bzw. „Neue Hilfestufe“ statt „Neu in diesem Level“.

### 5. Lernbuch

- Neuer Menüpunkt **„Lernbuch“** (`#/book`), nach „Lernen“. Er listet alle Einführungen, geordnet nach den Kapiteln des Pfads.
- Jeder Eintrag zeigt Nummer, Titel, „n von m Aufgaben geschafft“ und „gelesen/noch nicht gelesen“.

### 6. Aufgaben einer Einführung

- Zu einer Einführung gehören ihr Level und die folgenden Level bis zur nächsten Einführung (`lessonMissions`).
- Unten auf der Einführungsseite stehen sie mit Status. Knobel-Level sind markiert.

### 7. Golden

- Eine Einführung ist geschafft, wenn alle Pflicht-Level ihrer Aufgaben abgeschlossen sind (`lessonDone`). Knobel-Level zählen nicht.
- Dann werden golden:
  - ihr Eintrag im Lernbuch
  - ihre Buch-Station auf der Karte
  - ein Hinweis auf ihrer Seite
- Sind alle Einführungen eines Kapitels geschafft, bekommt die Kapitel-Überschrift im Lernbuch „Alles geschafft!“.
- **Auslegung:** „Kapitel“ bleibt das Wort für die Kapitel des Pfads, wie auf der Karte. Die Einführungen sind die Einträge darin. So hat „Kapitel“ nicht zwei Bedeutungen.

## Alternativen

- **Einführung als Abzweig neben dem Level:** verworfen. Der Seitenweg gehört den Knobel-Leveln, beide würden sich überlagern.
- **Einführungen im Lernbuch als „Kapitel 1–28“:** verworfen, weil die Karte „Kapitel“ schon für die Pfad-Kapitel verwendet.
- **Ermunterung schon während des Levels:** verworfen. Vor dem Lösen soll Hilfe ohne schlechtes Gewissen erreichbar sein (PD-009). Die Ermunterung kommt erst, wenn das Level geschafft ist.
- **„Nochmal allein versuchen“ über „Level neu beginnen“:** verworfen. Der Fortschritt soll nicht verloren gehen.

## Konsequenzen

- **Neu:**
  - `ui/learn/BookPage.tsx`, `ui/learn/TryAlone.tsx`
  - `lessonMissions`, `lessonDone`, `lessonBook`, `neededMuchHelp`
  - `workspace.retryLevel`, `retryLevelAlone`, `watchDemo`
  - die Route `book` und die Texte `book.*`, `learn.tryAlone.*`, `learn.lesson*`, `lesson.missions*`, `lesson.newTerms`, `lesson.newStage`, `levelHelp.topic.howto*`
- **Geändert:**
  - `ProgramHelp`/`AcceptorHelp` teilen ihren Text mit `ProgramHelpBody`/`AcceptorHelpBody`.
  - `ProgramPane` bekommt `showHelp`.
- **Entfernt:** der Text `lesson.defaultTitle`.
- Die Hauptnavigation hat sieben Einträge.
- **Hilfe nicht mehr „sticky“:** Mit Fragen und Antworten (ADR-047) war die Hilfe über dem Programm höher als ein Tablet im Querformat und verdeckte die Tabelle dauerhaft. Gefunden hat das die E2E-Suite im Profil „Tablet quer“. Die Hilfe scrollt jetzt mit; der Schritt steht ohnehin am Element. Anleitung und Vorführung bleiben oben stehen.

## Test-/Compliance-Nachweis

- `src/core/help.test.ts`: „Wie baue ich …?“ und `neededMuchHelp`.
- `src/state/level-help.test.ts`: starke Hilfe zählen, nicht die selbst geöffnete; `retryLevel` leert das Programm und behält den Abschluss.
- `src/state/lessons.test.ts`: Aufgaben einer Einführung samt Knobel-Level, golden, Lernbuch, Titel.
- `src/ui/learn/path-layout.test.tsx`: Buch-Stationen vor Haupt- und Knobel-Leveln, keine Überlagerung.
- **E2E (alle sechs Projekte):**
  - Karte mit 28 Buch-Stationen und vorgeschlagener erster Einführung (`levels.spec.ts`)
  - Buch-Station, Überspringen über die Level-Station, Lernbuch mit golden, Aufgaben unter der Einführung, „Wie baue ich ein Programm?“, „Nochmal allein versuchen“ (`lessons.spec.ts`)
  - Tastaturweg über die Buch-Station (`keyboard-only.spec.ts`)
  - Programmhilfe in der Sandbox (`guides.spec.ts`)

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
