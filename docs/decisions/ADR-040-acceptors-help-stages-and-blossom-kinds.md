# ADR-040: Akzeptoren, Hilfestufen und Blütensorten

**Status:** Accepted (26.11.2026; Konzept `docs/concepts/akzeptoren-und-sprachen.md`, vom Projektinhaber angenommen, Umsetzungsdetails vom Coding-Agenten; ergänzt ADR-003, ADR-004, ADR-015 und ADR-035, setzt PD-012 um)  
**Gültig für:** Panda Garden v1

## Kontext

Der Projektinhaber hat das Konzept für Akzeptoren, Wörter und Sprachen samt Empfehlungen angenommen und ergänzt:

- längere Wörter
- ein Sensor „Blüte?“ mit mehr als zwei Antworten
- am Anfang eine ausdrückliche Wortende-Regel in jedem Zustand, später implizit
- später ein stilles Nein
- am Anfang die implizite Aktion „vorwärts“ sichtbar
- ein Konzept zum einfachen Umstellen

Danach kam der Auftrag: „Bitte setze das entsprechend um.“

## Entscheidung

### Akzeptor als eingeschränkter Automat derselben Engine

- `Automaton.kind: "acceptor"`, Zustände mit `accepting` (true, false oder fehlend = noch offen).
- Phase 1 der Validierung erzwingt die Einschränkungen:
  - jeder Zustand wählt genau `blossomKind` (`ACCEPTOR_SENSOR_NOT_ALLOWED`)
  - jede Regel hat genau die Aktion `move` (`ACCEPTOR_ACTION_NOT_ALLOWED`)
  - keine Regel führt nach `STOP` (`ACCEPTOR_STOP_NOT_ALLOWED`)
  - `accepting` gibt es nur bei Akzeptoren (`ACCEPTING_ON_MEALY`)
- `step.ts` bleibt unverändert. Neu sind nur die **Endprüfung vor und nach jedem Schritt** (`simulation/acceptor-run.ts`) und das Laufergebnis `verdict` und `haltReason` (`endOfWord`, `noRule`).
  - Die Endprüfung ist kein Schritt.
  - Ein Wort der Länge `n` braucht höchstens `n` Schritte.
- **Beete** erzeugt `wordWorld(word)`:
  - das Wort in Zeile 1, danach ein Wortende-Feld und ein Felsen
  - Breite `max(3, n + 2)`, Höhe 3
  - Gespeichert wird nur das Wort. Beete sind deshalb von der Weltgröße 20 ausgenommen, ihre Grenze ist `wordLengthMax` = 40.
- Validierung und Lauf erhalten den **Kontext** `{ alphabet, stage }` aus dem Level oder dem Sandbox-Projekt.

### Hilfestufen

`acceptorRules(stage)` in `core/acceptor.ts` ist die **einzige Definition** der vier Stufen:

| Stufe | `showReadMove` | `endOfWord` | `missingRule` | `completeToFinish` |
|---|---|---|---|---|
| `explicit` | ja | `decide` | `error` | ja |
| `readsForward` | nein | `decide` | `error` | ja |
| `acceptingStates` | nein | `defaultReject` | `error` | ja |
| `classic` | nein | `defaultReject` | `reject` | nein |

- Engine, Checker, Diagnosen und UI fragen nur diese Funktion, nie die Stufe selbst.
- Eingebaute Level verschiebt man, indem man `acceptor.stage` in `builtin-levels.json` ändert.
- Diagnosen:
  - `END_OF_WORD_UNDECIDED` und `ACCEPTOR_INCOMPLETE` sind **Warnungen**. Ein halb fertiger Automat lässt sich so schon an einzelnen Wörtern ausprobieren.
  - Zur Laufzeit beenden ein offenes Wortende (`UNDECIDED_AT_END_OF_WORD`) oder eine fehlende Regel (`NO_MATCHING_TRANSITION`) den Lauf mit Fehler. In Stufe 4 endet eine fehlende Regel dagegen mit `reject`, Grund `noRule`.
  - In Stufe 1 bis 3 verhindern offene Fälle den Abschluss (`openCasesOf`).
- „Mehr Hilfe anzeigen“ ist eine Geräteeinstellung. Sie ändert nur die Darstellung (`acceptorView`), nie ein Ergebnis.
- „Fangzustand ergänzen“ (`addTrapState`) führt alle fehlenden Fälle in einen Zustand „Falle“. Ein Eigenschaftstest zeigt: Die Sprache bleibt dieselbe wie mit stillem Nein.
- Das Merkmal `accepting` bleibt bei Akzeptoren auch als `false` in der kanonischen Form, denn es bedeutet „entschieden: Nein“.

### Blütensorten und Sensor „Blüte?“

- Welt: `blossoms[].kind` mit dem Wert `white`. Fehlt das Feld, ist es die Standardsorte `pink` (Kirschblüte). Die kanonische Form lässt `pink` weg, deshalb bleiben Welt- und Level-Hashes gleich.
- Sensor `blossomKind` mit `SENSOR_DOMAINS` (`none`, `pink`, `white`). Abdeckung, Überschneidung und Bedingungsauswahl rechnen mit dem Produkt der Wertebereiche.
- `blossomKind` steht in der kanonischen Sensorreihenfolge am Ende. Vorhandene Automaten behalten so ihre Hashes.
- `placeBlossom` pflanzt rosa. `pickBlossom` und `noBlossomsRemaining` gelten für jede Sorte. `blossomAt` und `noBlossomsRemaining` haben ein optionales Feld `kind`.
- Eigene Grafik `blossom-white.svg`: eine Margerite in gleicher Größe wie die Kirschblüte, in Form und Farbe verschieden.
- Der Welteditor hat das Werkzeug „Weiße Blüte“.

### Level, Lernpfad, Editor und Sandbox

- Ein Akzeptor-Level ist `mode: "acceptor"` mit `acceptor: { alphabet, stage, words[] }` und leerem `testCases`. Das erste Wort ist das Hauptwort.
  - `testCasesOf(level)` macht aus den Wörtern Testwelten.
  - Auswahl, Debugger und Ergebnisse funktionieren dadurch wie bei Welten.
  - Die Lernseite zeigt eine Wortliste, die Wortleiste mit Lesekopf und „Eigenes Wort testen“.
- Kapitel 8 „Wörter und Sprachen“ (L33 bis L41) und Kapitel 9 „Bunte Beete“ (L42 bis L46), jeweils mit Referenzautomaten.
  - Die Hilfestufe steigt innerhalb eines Kapitels nie ab.
  - Wechselt sie, zeigt die Aufgabe „Neu in diesem Level“.
- Leveleditor: Modus „Sprache erkennen (Akzeptor)“ mit Wort-Editor, Alphabet, Hilfestufe und „Wörter bis Länge n ergänzen“. Das Urteil neuer Wörter setzt die Autorin.
- Sandbox: „Neuer Akzeptor mit Wort“. Das Projekt speichert `acceptor: { alphabet, stage, word }` statt einer Welt. Die Hilfestufe lässt sich jederzeit umstellen, der Automat bleibt dabei erhalten.

### Format

Alle neuen Felder sind **optional in Schemaversion 1**. Das Konzept hatte Schemaversion 2 empfohlen, weil es von einer Umsetzung nach 1.0 ausging. Version 1.0 ist aber noch nicht veröffentlicht, es gibt nur den lokalen Release-Kandidaten. Deshalb gilt der Präzedenzfall von ADR-035:

- Ältere Dateien bleiben gültig, eine Migration entfällt.
- Nur `1.0.0-rc.1` würde neue Akzeptor-Dateien mit `SCHEMA_VIOLATION` ablehnen.

## Alternativen

- **Schemaversion 2 mit Identitätsmigration:** zurückgestellt, siehe oben. Vor der ersten Veröffentlichung bringt sie nur Aufwand.
- **Eigenes Feld `words` statt leerem `testCases`:** Das Feld `testCases` bleibt Pflicht und ist bei Akzeptor-Leveln leer. So bleibt der Typ `Level` für alle vorhandenen Stellen gleich. Das Schema verlangt mit `if`/`then`: Akzeptor-Level haben keine Testwelten, andere Level haben keine Wörter.
- **Stufe als Zahl im Code abfragen:** verworfen. Verstreute Abfragen machten die Stufen schwer verschiebbar.

## Konsequenzen

- Neue Module:
  - `core/acceptor.ts`
  - `simulation/acceptor-run.ts`
  - `state/acceptor-help.ts`
  - `state/bed.ts`
  - `ui/program/AcceptorTable.tsx`
  - `ui/simulation/WordBar.tsx`
  - `ui/learn/WordList.tsx`, `ui/learn/StageIntro.tsx`
  - `ui/create/WordsEditor.tsx`
  - `ui/sandbox/BedPanel.tsx`
- Neue Diagnosecodes nach `diagnostics-and-run-status.md`.
- Die Tabelle eines Akzeptors zeigt eine Karte je Zustand statt einer breiten Matrix, damit man nicht seitlich scrollen muss (Rückmeldung des Projektinhabers zu „Das erste Zeichen“).
- `tools/validate_bundle.py` prüft Akzeptoren unabhängig, mit eigener Implementierung.

## Test-/Compliance-Nachweis

- `fixtures/golden/acceptor-cases.json`: 14 Fälle, geprüft von TypeScript und Python.
- `src/simulation/acceptor.test.ts`:
  - Beete
  - Stufen
  - Läufe
  - Debugger
  - Bearbeiten
  - Eigenschaftstest Fangzustand = stilles Nein
- `tests/golden/acceptor-levels.test.ts`:
  - „immer Ja“ und „immer Nein“ bestehen kein Level
  - die Referenzen trennen die beschriebene Sprache auf allen Wörtern bis Länge 6 (bei drei Zeichen bis Länge 4)
  - die Stufe steigt innerhalb eines Kapitels nur an
- `src/state/sandbox-acceptor.test.ts`, `src/core/level-commands.test.ts`.
- E2E `e2e/acceptors.spec.ts`: Lösen in der Tabelle, offenes Wortende, langes eigenes Wort, Sandbox, axe.

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
