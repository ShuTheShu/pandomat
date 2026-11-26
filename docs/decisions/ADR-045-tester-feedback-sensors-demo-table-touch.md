# ADR-045: Rückmeldungen eines Testers – Sensoren nach und nach, Vorführung, schlankere Tabelle, Abschluss-Dialog, Touch

**Status:** Accepted (26.11.2026; Notizen des Projektinhabers aus einem Test mit einem Kind, Umsetzungsdetails vom Coding-Agenten; setzt PD-015 um, ergänzt ADR-038, ADR-041, ADR-043 und ADR-044)  
**Gültig für:** Panda Garden v1

## Kontext

Notizen des Projektinhabers nach einem Test:

1. Die Sensoren verwirren am Anfang. Sie sollen in den ersten Leveln ausgeblendet sein und dann einer nach dem anderen eingeführt werden.
2. „Was muss ich jetzt tun?“ ist zu aufdringlich. In den ersten ein, zwei Missionen ist das gut, danach soll die Hilfe viel weniger auffallen.
3. Der Tester hat nach dem Lösen den Knopf zum nächsten Level übersehen.
4. Die Zustandsübergangstabelle muss besser eingeführt werden. Vorschlag: bei neuen Konzepten erst eine Vorführung zum Zuschauen, dann selbst üben.
5. In der Tabellenansicht lenkt zu viel erklärender Text vom Wesentlichen ab.
6. Einen neuen Zustand erwartet man unter den bestehenden, nicht ganz oben.
7. Beim Folgezustand soll man direkt einen neuen Zustand anlegen können.
8. Auf Touch-Geräten verschiebt man oft die Welt oder das Diagramm, statt die Seite zu scrollen.

## Entscheidung

### 1. Sensoren nach und nach

- Jeder Sensor bekommt einen Lexikon-Begriff mit dem Feld `sensor`, z. B. `sensor-felsen-vorne`.
- Die Station im Lernpfad, die den Sensor zuerst braucht, führt ihn in `concepts` ein. Er erscheint dort also unter „Neu in diesem Level“:

  | Level | neuer Sensor |
  |---|---|
  | L48 | Felsen vorne |
  | L02 | Auf Blüte |
  | L20 | Bonsai vorne |
  | L07 | Felsen links |
  | L09 | Felsen rechts |
  | L42 | Blüte? |

- `sensorsAvailableAt(levelId)` (`state/learn-path.ts`) sammelt die Sensoren aller Stationen bis zu diesem Level. Der Programmeditor erhält sie als `availableSensors`, die Sensorauswahl zeigt nur diese.
- Ohne Sensor fehlt die Auswahl ganz: Das betrifft L04 bis L16.
- Ein Sensor, den ein Zustand schon benutzt, bleibt sichtbar. Ältere Programme lassen sich so weiter bearbeiten.
- Eigene Level, Kopien und die Sandbox bieten alle Sensoren an.
- Die Regel „Blüte? nur bei weißen Blüten“ bleibt zusätzlich bestehen.
- Ein Golden-Test prüft:
  - Jede Referenzlösung braucht nur angebotene Sensoren.
  - Jeder Sensor wird genau einmal eingeführt, in einem Level, dessen Referenzlösung ihn benutzt.

### 2. Hilfe weniger aufdringlich

- In den ersten beiden Programm-Leveln des Pfads (L04, L05) bleibt der geschlossene Knopf groß und erklärt.
- Danach ist er ein kleiner Knopf am rechten Rand, ohne Erklärtext. Die geöffnete Hilfe bleibt gleich.
- Anleitungs-Level zeigen ihre Schritte weiterhin immer, das ist ihr Zweck (PD-013).

### 3. Dialog „Super, geschafft!“

- Wird ein eingebautes Level während des Besuchs abgeschlossen, öffnet sich nach 0,9 s ein modaler Dialog (`<dialog>`, `LevelCompleteDialog`).
- Der Dialog bietet groß „Weiter mit ‹nächstes Level›“ an, sonst „Zur Levelübersicht“, und „Hier bleiben“. Der Fokus liegt auf „Weiter“.
- Ein schon abgeschlossenes Level feiert beim erneuten Öffnen nicht noch einmal.
- Eigene Level zeigen keinen Dialog, weil Autorinnen dort weiterarbeiten.
- Die Zusammenfassung unter der Welt bleibt unverändert.
- Jedes Level bekommt einen eigenen Arbeitsbereich (React-Schlüssel mit der Level-ID). Dialog, Hilfe und Vorführung beginnen so in jedem Level frisch.

### 4. Vorführung

- **Was abläuft:** Die Vorführung spielt die Schritte der Anleitung des Levels (`guide`) mit den echten Editor-Befehlen ab.
  - `followGuideStep` ist dieselbe Funktion, mit der der Golden-Test jede Anleitung prüft.
  - `demoTick` führt Bestätigen, Einzelschritt und Test aus. Den Test lässt sie mit Tempo „normal“ laufen.
- **Ablauf in der Oberfläche:**
  - Die Hilfe zeigt jeden Schritt mit Rahmen etwa 2,6 s lang, dann passiert er.
  - Auf Telefonen wechselt die Vorführung selbst in die passende Ansicht.
  - „Anhalten“, „Weiter“ und „Beenden“ steuern den Ablauf. Am Ende steht „Jetzt selbst probieren“.
- **Eigene Sitzung:** Die Vorführung läuft in einer eigenen Sitzung (`createDemoStore`) mit eigenem Fortschritt und ohne Speichern.
  - Die ganze Levelseite zeigt solange diese Sitzung.
  - Das eigene Programm, der Fortschritt und die Versionen bleiben unberührt.
- **Angeboten wird sie**, wo ein Level eine Anleitung hat und neue Begriffe einführt:
  - „Vorführung ansehen“ in „Neu in diesem Level“
  - in der geöffneten Hilfe, solange das Programm leer ist
  - sonst als „Vorführen“ im Kopf der Hilfe

  Das betrifft L04, L47, L48, L01, L02 und L49. Danach übt man in der Anleitung bzw. im Level selbst.

### 5. Weniger Text in der Tabelle

- Entfallen sind:
  - „Keine Sensoren gewählt …“
  - „Lies jede Zeile als Satz …“
  - die lange Erklärung bei leeren Zuständen. Dort steht jetzt nur noch „Noch keine Regel.“
- Die Sensorauswahl heißt sichtbar nur „Sensoren“. Der vollständige Name bleibt für Screenreader.
- Ein Zustand ohne Regeln zeigt keine Warnungen. Sie stehen in der Hinweisliste, die jetzt unter dem Programm steht.
- Die Erklärungen bleiben in der eingeklappten Programmhilfe (ADR-044).
- Die Akzeptor-Tabelle behält ihren Lesehinweis, weil er die Hilfestufe erklärt (PD-012).

### 6. und 7. Zustände anlegen

- In der Tabelle steht „Zustand hinzufügen“ unter dem letzten Zustand, im Graphen weiter in der Werkzeugleiste.
- Die Auswahl des Folgezustands (und die Zellen der Akzeptor-Tabelle) bietet „+ Neuer Zustand“ an.
  - Neue Befehle: `setTargetToNewState` und `setSymbolTargetToNewState`.
  - Sie legen den Zustand an und setzen ihn als Ziel, in einem Rückgängig-Schritt.

### 8. Touch

- **Welt:** In einer Welt, die nur angezeigt wird, scrollt ein Finger die Seite (`touch-action: pan-x pan-y`, auch gegen das Inline-Style von PixiJS am Canvas). Zwei Finger zoomen. Im Welteditor zeichnet ein Finger weiter.
- **Diagramm:** Ein Finger auf der leeren Fläche erreicht React Flow nicht. Er wird beim Capturing angehalten, und das CSS gibt das Scrollen frei. Mit dem zweiten Finger sieht d3-zoom beide Berührungen und verschiebt oder zoomt das Diagramm.
- Knoten, Regeln und Anfasser behalten ihr Ziehen. Die Maus verhält sich wie bisher.

## Alternativen

- **Sensoren je Level im Level-Format festlegen:** verworfen. Eine neue Schemaangabe wäre nötig. Die Einführung ist eine Frage des Lernpfads, und Begriffe führt der Pfad schon ein.
- **Vorführung als Video oder eigene Schrittfolge:** verworfen. Die Anleitungen beschreiben schon jeden Schritt und sind durch Tests abgesichert. Eine zweite Beschreibung würde auseinanderlaufen.
- **Vorführung im eigenen Programm:** verworfen. Sie würde speichern und das Level als geschafft zählen.
- **Abschluss als Hinweisleiste statt Dialog:** verworfen. Eine weitere Leiste kann man ebenso übersehen.
- **Touch: Diagramm nur über Knöpfe bewegen:** verworfen. Zwei Finger sind vertraut, und React Flow kann sie, wenn ein Finger allein nicht ankommt.

## Konsequenzen

- **Neu:**
  - `state/guide-demo.ts`
  - `ui/learn/LevelCompleteDialog.tsx`
  - `sensorsAvailableAt`
  - Lexikon-Begriffe für die sechs Sensoren
  - die Texte `demo.*`, `learn.completeDialog.*`, `program.sensors`, `program.newStateTarget`
- **Entfernt:** die Texte `program.noSensors` und `program.readRule`.
- **E2E-Tests:** Nach dem Abschluss eines eingebauten Levels schließen sie den Dialog mit „Hier bleiben“ (`stayAfterCompletion`), wenn sie auf derselben Seite weiterklicken.

## Test-/Compliance-Nachweis

- `tests/golden/learn-path.test.ts`: Sensoren nach und nach, passend zu den Referenzlösungen.
- `src/state/guide-demo.test.ts`: Jede der zehn Anleitungen läuft als Vorführung bis zum Ende. Die Hauptwelt besteht, das eigene Programm und der Fortschritt bleiben leer.
- `src/ui/program/TransitionTable.test.tsx`:
  - angebotene Sensoren
  - „+ Neuer Zustand“ mit einem Rückgängig-Schritt
  - kurzer Text bei leeren Zuständen
- E2E `e2e/tester-feedback.spec.ts`:
  - alle acht Punkte
  - Touch über das Chromium-DevTools-Protokoll auf dem Telefonprofil
- Pixel-Referenz `table-0-1-5-sensors` nach Sichtprüfung erneuert (weniger Text).

## Ablösung

Änderungen an dieser Entscheidung erfordern eine neue dokumentierte ADR und Anpassung der normativen Spezifikationen und Akzeptanztests.
